using Domain.Shared.DTOs.AI;
using Domain.Shared.Services.AI;
using Microsoft.Extensions.Logging;
using Microsoft.SemanticKernel;
using Microsoft.SemanticKernel.Connectors.InMemory;
using Microsoft.SemanticKernel.Memory;

namespace Domain.AI.Services;

public sealed class RAGService : IRAGService
{
    private readonly ISemanticTextMemory _memory;
    private readonly IEmbeddingService _embeddingService;
    private readonly ILogger<RAGService> _logger;
    private const string CollectionName = "learning-concepts";

    public RAGService(
        ISemanticTextMemory memory,
        IEmbeddingService embeddingService,
        ILogger<RAGService> logger)
    {
        _memory = memory;
        _embeddingService = embeddingService;
        _logger = logger;
    }

    public async Task<RAGQueryResponse> QueryAsync(RAGQueryRequest request, CancellationToken ct = default)
    {
        var stopwatch = System.Diagnostics.Stopwatch.StartNew();
        
        try
        {
            var results = new List<RAGDocument>();
            
            await foreach (var memory in _memory.SearchAsync(
                CollectionName, 
                request.Query, 
                limit: request.TopK, 
                minRelevanceScore: request.MinScore, 
                cancellationToken: ct))
            {
                if (request.FilterTags?.Length > 0)
                {
                    // Filter by tags in metadata
                    var metadataTags = memory.Metadata?.GetValueOrDefault("tags") as string[] ?? [];
                    if (!request.FilterTags.Any(t => metadataTags.Contains(t))) continue;
                }
                
                results.Add(new RAGDocument(
                    Id: memory.Id,
                    Content: memory.Text,
                    Source: memory.Metadata?.GetValueOrDefault("source") as string ?? "unknown",
                    Score: memory.Relevance,
                    Metadata: memory.Metadata?.ToDictionary(kvp => kvp.Key, kvp => (object)kvp.Value) ?? new()
                ));
            }
            
            stopwatch.Stop();
            _logger.LogDebug("RAG query returned {Count} results in {Elapsed}ms", results.Count, stopwatch.ElapsedMilliseconds);
            
            return new RAGQueryResponse(results.ToArray(), stopwatch.Elapsed);
        }
        catch (Exception ex)
        {
            stopwatch.Stop();
            _logger.LogError(ex, "RAG query failed");
            return new RAGQueryResponse(Array.Empty<RAGDocument>(), stopwatch.Elapsed);
        }
    }

    public async Task IndexConceptAsync(string conceptId, string title, string content, string[] tags, CancellationToken ct = default)
    {
        try
        {
            var metadata = new Dictionary<string, object>
            {
                ["conceptId"] = conceptId,
                ["title"] = title,
                ["tags"] = tags,
                ["source"] = "curriculum",
                ["indexedAt"] = DateTime.UtcNow
            };
            
            // Split content into chunks for better retrieval
            var chunks = SplitIntoChunks(content, 500, 50);
            
            for (int i = 0; i < chunks.Length; i++)
            {
                var chunkId = $"{conceptId}-chunk-{i}";
                await _memory.SaveInformationAsync(
                    CollectionName,
                    chunks[i],
                    chunkId,
                    description: title,
                    additionalMetadata: metadata,
                    cancellationToken: ct);
            }
            
            _logger.LogInformation("Indexed concept {ConceptId} with {ChunkCount} chunks", conceptId, chunks.Length);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to index concept {ConceptId}", conceptId);
            throw;
        }
    }

    public async Task RemoveConceptAsync(string conceptId, CancellationToken ct = default)
    {
        try
        {
            // Note: In-memory connector doesn't support delete by prefix easily
            // In production with Qdrant/Pinecone, use prefix delete
            _logger.LogWarning("RemoveConceptAsync not fully implemented for in-memory. Use persistent vector DB for production.");
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to remove concept {ConceptId}", conceptId);
        }
    }

    public async Task ReindexAllAsync(CancellationToken ct = default)
    {
        // This would be called from a background job
        // Implementation depends on catalog access
        _logger.LogInformation("Full reindex triggered");
        await Task.CompletedTask;
    }

    private string[] SplitIntoChunks(string text, int chunkSize, int overlap)
    {
        if (text.Length <= chunkSize) return [text];
        
        var chunks = new List<string>();
        for (int i = 0; i < text.Length; i += chunkSize - overlap)
        {
            var length = Math.Min(chunkSize, text.Length - i);
            chunks.Add(text.Substring(i, length));
            if (i + length >= text.Length) break;
        }
        return chunks.ToArray();
    }
}

// Alternative: Persistent Vector Store (Qdrant/Pinecone/Weaviate)
public sealed class PersistentRAGService : IRAGService
{
    private readonly HttpClient _httpClient;
    private readonly IEmbeddingService _embeddingService;
    private readonly ILogger<PersistentRAGService> _logger;
    private readonly string _collectionName;
    private readonly string _apiUrl;
    private readonly string _apiKey;

    public PersistentRAGService(
        HttpClient httpClient,
        IEmbeddingService embeddingService,
        ILogger<PersistentRAGService> logger,
        IConfiguration configuration)
    {
        _httpClient = httpClient;
        _embeddingService = embeddingService;
        _logger = logger;
        _collectionName = configuration["RAG:CollectionName"] ?? "learning-concepts";
        _apiUrl = configuration["RAG:ApiUrl"] ?? "http://localhost:6333"; // Qdrant default
        _apiKey = configuration["RAG:ApiKey"] ?? "";
    }

    public async Task<RAGQueryResponse> QueryAsync(RAGQueryRequest request, CancellationToken ct = default)
    {
        var stopwatch = System.Diagnostics.Stopwatch.StartNew();
        
        try
        {
            var queryVector = await _embeddingService.GenerateSingleEmbeddingAsync(request.Query, ct);
            
            var payload = new
            {
                collection_name = _collectionName,
                vector = queryVector,
                limit = request.TopK,
                score_threshold = request.MinScore,
                with_payload = true
            };
            
            var response = await _httpClient.PostAsJsonAsync($"{_apiUrl}/collections/{_collectionName}/points/search", payload, ct);
            response.EnsureSuccessStatusCode();
            
            var result = await response.Content.ReadFromJsonAsync<QdrantSearchResponse>(ct);
            
            var documents = result?.result.Select(r => new RAGDocument(
                Id: r.id,
                Content: r.payload.GetValueOrDefault("text")?.ToString() ?? "",
                Source: r.payload.GetValueOrDefault("source")?.ToString() ?? "unknown",
                Score: r.score,
                Metadata: r.payload.ToDictionary(kvp => kvp.Key, kvp => (object?)kvp.Value?.ToString() ?? "")
            )).ToArray() ?? Array.Empty<RAGDocument>();
            
            stopwatch.Stop();
            return new RAGQueryResponse(documents, stopwatch.Elapsed);
        }
        catch (Exception ex)
        {
            stopwatch.Stop();
            _logger.LogError(ex, "Persistent RAG query failed");
            return new RAGQueryResponse(Array.Empty<RAGDocument>(), stopwatch.Elapsed);
        }
    }

    public async Task IndexConceptAsync(string conceptId, string title, string content, string[] tags, CancellationToken ct = default)
    {
        var chunks = SplitIntoChunks(content, 500, 50);
        
        for (int i = 0; i < chunks.Length; i++)
        {
            var chunkId = $"{conceptId}-chunk-{i}";
            var vector = await _embeddingService.GenerateSingleEmbeddingAsync(chunks[i], ct);
            
            var payload = new
            {
                points = new[]
                {
                    new
                    {
                        id = chunkId,
                        vector = vector,
                        payload = new
                        {
                            conceptId,
                            title,
                            text = chunks[i],
                            source = "curriculum",
                            tags,
                            chunkIndex = i,
                            indexedAt = DateTime.UtcNow
                        }
                    }
                }
            };
            
            await _httpClient.PutAsJsonAsync($"{_apiUrl}/collections/{_collectionName}/points", payload, ct);
        }
    }

    public async Task RemoveConceptAsync(string conceptId, CancellationToken ct = default)
    {
        // Qdrant supports delete by filter
        var payload = new
        {
            filter = new
            {
                must = new[]
                {
                    new { key = "conceptId", match = new { value = conceptId } }
                }
            }
        };
        
        await _httpClient.SendAsync(new HttpRequestMessage(HttpMethod.Delete, $"{_apiUrl}/collections/{_collectionName}/points")
        {
            Content = JsonContent.Create(payload)
        }, ct);
    }

    public async Task ReindexAllAsync(CancellationToken ct = default)
    {
        _logger.LogInformation("Full reindex for persistent RAG");
        // Would iterate all concepts from catalog
        await Task.CompletedTask;
    }

    private string[] SplitIntoChunks(string text, int chunkSize, int overlap)
    {
        if (text.Length <= chunkSize) return [text];
        
        var chunks = new List<string>();
        for (int i = 0; i < text.Length; i += chunkSize - overlap)
        {
            var length = Math.Min(chunkSize, text.Length - i);
            chunks.Add(text.Substring(i, length));
            if (i + length >= text.Length) break;
        }
        return chunks.ToArray();
    }

    private sealed record QdrantSearchResponse(QdrantSearchResult[] result);
    private sealed record QdrantSearchResult(string id, double score, Dictionary<string, object> payload);
}