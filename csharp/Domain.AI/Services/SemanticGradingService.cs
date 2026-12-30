using Domain.Shared.Configuration;
using Domain.Shared.DTOs.AI;
using Domain.Shared.Services.AI;
using Microsoft.Extensions.AI;
using Microsoft.Extensions.Options;
using Microsoft.SemanticKernel;
using Microsoft.SemanticKernel.ChatCompletion;

namespace Domain.AI.Services;

public sealed class SemanticGradingService : ISemanticGradingService
{
    private readonly IChatCompletionService _chatService;
    private readonly IEmbeddingService _embeddingService;
    private readonly AISettings _settings;
    private readonly ILogger<SemanticGradingService> _logger;
    private readonly Kernel _kernel;

    public SemanticGradingService(
        IChatCompletionService chatService,
        IEmbeddingService embeddingService,
        IOptions<AISettings> settings,
        ILogger<SemanticGradingService> logger,
        Kernel kernel)
    {
        _chatService = chatService;
        _embeddingService = embeddingService;
        _settings = settings.Value;
        _logger = logger;
        _kernel = kernel;
    }

    public async Task<SemanticGradeResponse> GradeAsync(SemanticGradeRequest request, CancellationToken ct = default)
    {
        var stopwatch = System.Diagnostics.Stopwatch.StartNew();
        
        try
        {
            // 1. Keyword-based quick check (deterministic)
            var keywordScore = CalculateKeywordScore(request.UserAnswer, request.Keywords);
            
            // 2. Embedding similarity
            var similarityScore = await CalculateSimilarityAsync(request, ct);
            
            // 3. LLM Judge for borderline cases (40-70% keyword score)
            SemanticGradeResponse? llmResult = null;
            if (keywordScore >= 0.4 && keywordScore <= 0.7 && _settings.EnableSemanticGrading)
            {
                llmResult = await GradeWithLLMAsync(request, ct);
            }
            
            // 4. Combine scores
            var finalScore = CombineScores(keywordScore, similarityScore, llmResult);
            var passed = finalScore >= _settings.SemanticThreshold;
            
            stopwatch.Stop();
            
            return new SemanticGradeResponse(
                Passed: passed,
                Confidence: CalculateConfidence(keywordScore, similarityScore, llmResult),
                SimilarityScore: similarityScore,
                Feedback: llmResult?.Feedback ?? GenerateBasicFeedback(request, keywordScore, similarityScore),
                MatchedConcepts: llmResult?.MatchedConcepts ?? ExtractMatchedConcepts(request),
                MissingConcepts: llmResult?.MissingConcepts ?? ExtractMissingConcepts(request),
                ProcessingTime: stopwatch.Elapsed
            );
        }
        catch (Exception ex)
        {
            stopwatch.Stop();
            _logger.LogError(ex, "Semantic grading failed for concept {ConceptId}", request.ConceptId);
            
            // Fallback to keyword-only
            var fallbackScore = CalculateKeywordScore(request.UserAnswer, request.Keywords);
            return new SemanticGradeResponse(
                Passed: fallbackScore >= _settings.SemanticThreshold,
                Confidence: 0.5,
                SimilarityScore: 0,
                Feedback: "Automated grading unavailable, used keyword matching only.",
                MatchedConcepts: ExtractMatchedConcepts(request),
                MissingConcepts: ExtractMissingConcepts(request),
                ProcessingTime: stopwatch.Elapsed
            );
        }
    }

    public async Task<SemanticGradeResponse> GradeWithRAGAsync(SemanticGradeRequest request, CancellationToken ct = default)
    {
        // Enhance context with relevant knowledge base content
        var enhancedContext = await EnhanceContextWithRAGAsync(request, ct);
        var enhancedRequest = request with { Context = enhancedContext };
        return await GradeAsync(enhancedRequest, ct);
    }

    private double CalculateKeywordScore(string answer, string[] keywords)
    {
        if (keywords.Length == 0) return 0;
        var lower = answer.ToLowerInvariant();
        var matches = keywords.Count(k => lower.Contains(k.ToLowerInvariant()));
        return (double)matches / keywords.Length;
    }

    private async Task<double> CalculateSimilarityAsync(SemanticGradeRequest request, CancellationToken ct)
    {
        try
        {
            var answerEmbedding = await _embeddingService.GenerateSingleEmbeddingAsync(request.UserAnswer, ct);
            var idealEmbedding = await _embeddingService.GenerateSingleEmbeddingAsync(
                $"Question: {request.Question}\nKey concepts: {string.Join(", ", request.Keywords)}", ct);
            
            return CosineSimilarity(answerEmbedding, idealEmbedding);
        }
        catch
        {
            return 0;
        }
    }

    private async Task<SemanticGradeResponse?> GradeWithLLMAsync(SemanticGradeRequest request, CancellationToken ct)
    {
        var prompt = BuildGradingPrompt(request);
        
        var chatHistory = new ChatHistory();
        chatHistory.AddSystemMessage("You are an expert programming instructor grading student answers. Be precise, fair, and constructive.");
        chatHistory.AddUserMessage(prompt);
        
        var response = await _chatService.GetChatMessageContentAsync(chatHistory, cancellationToken: ct);
        var content = response.Content ?? "";
        
        return ParseLLMResponse(content);
    }

    private string BuildGradingPrompt(SemanticGradeRequest request)
    {
        return $$"""
            Grade this student's answer for a programming concept.
            
            Concept: {{request.ConceptId}}
            Question: {{request.Question}}
            Expected Keywords: {{string.Join(", ", request.Keywords)}}
            Student Answer: {{request.UserAnswer}}
            {{(!string.IsNullOrEmpty(request.Context) ? $"Additional Context: {request.Context}" : "")}}
            
            Provide a JSON response with:
            {
                "passed": boolean,
                "confidence": 0.0-1.0,
                "feedback": "constructive feedback for the student",
                "matched_concepts": ["concept1", "concept2"],
                "missing_concepts": ["concept3", "concept4"]
            }
            
            Grading criteria:
            - Does the answer demonstrate understanding of the core concept?
            - Are key technical terms used correctly?
            - Is the explanation coherent and accurate?
            - Partial credit for partially correct answers.
            """;
    }

    private SemanticGradeResponse? ParseLLMResponse(string content)
    {
        try
        {
            // Extract JSON from response
            var jsonStart = content.IndexOf('{');
            var jsonEnd = content.LastIndexOf('}');
            if (jsonStart >= 0 && jsonEnd > jsonStart)
            {
                var json = content.Substring(jsonStart, jsonEnd - jsonStart + 1);
                var doc = System.Text.Json.JsonDocument.Parse(json);
                var root = doc.RootElement;
                
                return new SemanticGradeResponse(
                    Passed: root.GetProperty("passed").GetBoolean(),
                    Confidence: root.GetProperty("confidence").GetDouble(),
                    SimilarityScore: 0, // Will be calculated separately
                    Feedback: root.GetProperty("feedback").GetString() ?? "",
                    MatchedConcepts: root.GetProperty("matched_concepts").EnumerateArray().Select(x => x.GetString()!).ToArray(),
                    MissingConcepts: root.GetProperty("missing_concepts").EnumerateArray().Select(x => x.GetString()!).ToArray(),
                    ProcessingTime: TimeSpan.Zero
                );
            }
        }
        catch
        {
            // Ignore parsing errors
        }
        return null;
    }

    private async Task<string> EnhanceContextWithRAGAsync(SemanticGradeRequest request, CancellationToken ct)
    {
        // This would integrate with IRAGService to fetch relevant content
        // For now, return the existing context
        return request.Context;
    }

    private double CosineSimilarity(float[] a, float[] b)
    {
        if (a.Length != b.Length) return 0;
        
        double dot = 0, normA = 0, normB = 0;
        for (int i = 0; i < a.Length; i++)
        {
            dot += a[i] * b[i];
            normA += a[i] * a[i];
            normB += b[i] * b[i];
        }
        
        if (normA == 0 || normB == 0) return 0;
        return dot / (Math.Sqrt(normA) * Math.Sqrt(normB));
    }

    private double CombineScores(double keywordScore, double similarityScore, SemanticGradeResponse? llmResult)
    {
        // Weighted combination: 30% keyword, 40% embedding, 30% LLM (if available)
        if (llmResult != null)
        {
            var llmScore = llmResult.Passed ? 0.85 : 0.35; // Approximate from confidence
            return (keywordScore * 0.3) + (similarityScore * 0.4) + (llmScore * 0.3);
        }
        return (keywordScore * 0.4) + (similarityScore * 0.6);
    }

    private double CalculateConfidence(double keywordScore, double similarityScore, SemanticGradeResponse? llmResult)
    {
        var baseConfidence = (keywordScore + similarityScore) / 2;
        if (llmResult != null)
        {
            return Math.Min(0.95, (baseConfidence + llmResult.Confidence) / 2);
        }
        return Math.Min(0.8, baseConfidence);
    }

    private string GenerateBasicFeedback(SemanticGradeRequest request, double keywordScore, double similarityScore)
    {
        if (keywordScore >= 0.7) return "Good understanding demonstrated with key terms.";
        if (keywordScore >= 0.4) return "Partial understanding. Review the missing concepts.";
        return "Answer needs significant improvement. Study the core concepts and try again.";
    }

    private string[] ExtractMatchedConcepts(SemanticGradeRequest request)
    {
        var lower = request.UserAnswer.ToLowerInvariant();
        return request.Keywords.Where(k => lower.Contains(k.ToLowerInvariant())).ToArray();
    }

    private string[] ExtractMissingConcepts(SemanticGradeRequest request)
    {
        var lower = request.UserAnswer.ToLowerInvariant();
        return request.Keywords.Where(k => !lower.Contains(k.ToLowerInvariant())).ToArray();
    }
}