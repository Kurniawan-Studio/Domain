using Domain.Shared.Configuration;
using Domain.Shared.DTOs.AI;
using Domain.Shared.Services.AI;
using Microsoft.Extensions.AI;
using Microsoft.Extensions.Options;

namespace Domain.AI.Services;

public sealed class EmbeddingService : IEmbeddingService
{
    private readonly IEmbeddingGenerator<string, Embedding<float>> _generator;
    private readonly AISettings _settings;
    private readonly ILogger<EmbeddingService> _logger;

    public EmbeddingService(
        IEmbeddingGenerator<string, Embedding<float>> generator,
        IOptions<AISettings> settings,
        ILogger<EmbeddingService> logger)
    {
        _generator = generator;
        _settings = settings.Value;
        _logger = logger;
    }

    public async Task<EmbeddingResponse> GenerateEmbeddingsAsync(EmbeddingRequest request, CancellationToken ct = default)
    {
        var stopwatch = System.Diagnostics.Stopwatch.StartNew();
        
        try
        {
            var embeddings = await _generator.GenerateAsync(request.Texts, ct);
            
            var vectors = embeddings.Select(e => e.Vector.ToArray()).ToArray();
            var totalTokens = embeddings.Sum(e => e.TokenCount ?? 0);
            
            stopwatch.Stop();
            
            _logger.LogInformation("Generated {Count} embeddings in {Elapsed}ms, tokens: {Tokens}", 
                vectors.Length, stopwatch.ElapsedMilliseconds, totalTokens);

            return new EmbeddingResponse(vectors, totalTokens, stopwatch.Elapsed);
        }
        catch (Exception ex)
        {
            stopwatch.Stop();
            _logger.LogError(ex, "Failed to generate embeddings for {Count} texts", request.Texts.Length);
            throw;
        }
    }

    public async Task<float[]> GenerateSingleEmbeddingAsync(string text, CancellationToken ct = default)
    {
        var embedding = await _generator.GenerateAsync(text, ct);
        return embedding.Vector.ToArray();
    }
}

// Semantic Kernel based implementation (alternative)
public sealed class SemanticKernelEmbeddingService : IEmbeddingService
{
    private readonly Kernel _kernel;
    private readonly AISettings _settings;
    private readonly ILogger<SemanticKernelEmbeddingService> _logger;

    public SemanticKernelEmbeddingService(
        Kernel kernel,
        IOptions<AISettings> settings,
        ILogger<SemanticKernelEmbeddingService> logger)
    {
        _kernel = kernel;
        _settings = settings.Value;
        _logger = logger;
    }

    public async Task<EmbeddingResponse> GenerateEmbeddingsAsync(EmbeddingRequest request, CancellationToken ct = default)
    {
        var stopwatch = System.Diagnostics.Stopwatch.StartNew();
        
        try
        {
            var embeddingService = _kernel.GetRequiredService<IEmbeddingGenerator<string, Embedding<float>>>();
            var embeddings = await embeddingService.GenerateAsync(request.Texts, ct);
            
            var vectors = embeddings.Select(e => e.Vector.ToArray()).ToArray();
            var totalTokens = embeddings.Sum(e => e.TokenCount ?? 0);
            
            stopwatch.Stop();
            return new EmbeddingResponse(vectors, totalTokens, stopwatch.Elapsed);
        }
        catch (Exception ex)
        {
            stopwatch.Stop();
            _logger.LogError(ex, "Semantic Kernel embedding generation failed");
            throw;
        }
    }

    public async Task<float[]> GenerateSingleEmbeddingAsync(string text, CancellationToken ct = default)
    {
        var embeddingService = _kernel.GetRequiredService<IEmbeddingGenerator<string, Embedding<float>>>();
        var embedding = await embeddingService.GenerateAsync(text, ct);
        return embedding.Vector.ToArray();
    }
}