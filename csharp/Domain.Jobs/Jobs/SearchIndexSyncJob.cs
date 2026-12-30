using Domain.Shared.DTOs.Jobs;
using Domain.Shared.Services.Jobs;
using Domain.Shared.Services.Search;
using Hangfire;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Domain.Jobs.Jobs;

[Queue("search")]
public sealed class SearchIndexSyncJob : ISearchIndexSyncService
{
    private readonly IServiceProvider _serviceProvider;
    private readonly ILogger<SearchIndexSyncJob> _logger;
    private readonly ISearchService _searchService;

    public SearchIndexSyncJob(
        IServiceProvider serviceProvider,
        ILogger<SearchIndexSyncJob> logger,
        ISearchService searchService)
    {
        _serviceProvider = serviceProvider;
        _logger = logger;
        _searchService = searchService;
    }

    public async Task<JobResultDto> SyncConceptAsync(SearchIndexSyncJobDto request, CancellationToken ct = default)
    {
        var stopwatch = System.Diagnostics.Stopwatch.StartNew();

        try
        {
            if (request.Operation == SyncOperation.Delete)
            {
                await _searchService.DeleteDocumentAsync("concepts", request.EntityId, ct);
                _logger.LogInformation("Deleted concept {ConceptId} from search index", request.EntityId);
            }
            else
            {
                var document = await BuildConceptDocumentAsync(request.EntityId, ct);
                if (document != null)
                {
                    await _searchService.IndexDocumentAsync("concepts", document, ct);
                    _logger.LogInformation("Indexed concept {ConceptId} in search", request.EntityId);
                }
            }

            stopwatch.Stop();
            return new JobResultDto(true, null, new Dictionary<string, object> { ["operation"] = request.Operation.ToString(), ["entityId"] = request.EntityId }, stopwatch.Elapsed);
        }
        catch (Exception ex)
        {
            stopwatch.Stop();
            _logger.LogError(ex, "Failed to sync concept {EntityId} ({Operation})", request.EntityId, request.Operation);
            return new JobResultDto(false, ex.Message, null, stopwatch.Elapsed);
        }
    }

    public async Task<JobResultDto> FullReindexAsync(CancellationToken ct = default)
    {
        var stopwatch = System.Diagnostics.Stopwatch.StartNew();

        try
        {
            using var scope = _serviceProvider.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<JobsDbContext>();

            // Create index with proper mappings
            await _searchService.CreateIndexAsync("concepts", GetConceptIndexSettings(), ct);

            var concepts = await db.Concepts
                .Where(c => c.IsPublished)
                .ToListAsync(ct);

            var indexed = 0;
            var batchSize = 100;
            
            for (int i = 0; i < concepts.Count; i += batchSize)
            {
                var batch = concepts.Skip(i).Take(batchSize).ToList();
                var documents = batch.Select(BuildConceptDocument).ToList();
                
                await _searchService.BulkIndexAsync("concepts", documents, ct);
                indexed += documents.Count;
                
                _logger.LogInformation("Indexed batch {Batch}/{Total} ({Indexed} concepts)", 
                    i / batchSize + 1, (concepts.Count + batchSize - 1) / batchSize, indexed);
            }

            stopwatch.Stop();
            _logger.LogInformation("Full reindex completed: {Indexed} concepts in {Elapsed}ms", indexed, stopwatch.ElapsedMilliseconds);

            return new JobResultDto(true, null, new Dictionary<string, object> { ["indexed"] = indexed }, stopwatch.Elapsed);
        }
        catch (Exception ex)
        {
            stopwatch.Stop();
            _logger.LogError(ex, "Full reindex failed");
            return new JobResultDto(false, ex.Message, null, stopwatch.Elapsed);
        }
    }

    public async Task<JobResultDto> IncrementalSyncAsync(DateTime since, CancellationToken ct = default)
    {
        var stopwatch = System.Diagnostics.Stopwatch.StartNew();

        try
        {
            using var scope = _serviceProvider.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<JobsDbContext>();

            var updatedConcepts = await db.Concepts
                .Where(c => c.IsPublished && c.UpdatedAt >= since)
                .ToListAsync(ct);

            var indexed = 0;
            foreach (var concept in updatedConcepts)
            {
                var document = BuildConceptDocument(concept);
                await _searchService.IndexDocumentAsync("concepts", document, ct);
                indexed++;
            }

            // Handle deletions (concepts unpublished since last sync)
            var deletedConcepts = await db.Concepts
                .Where(c => !c.IsPublished && c.UpdatedAt >= since)
                .Select(c => c.Id)
                .ToListAsync(ct);

            foreach (var id in deletedConcepts)
            {
                await _searchService.DeleteDocumentAsync("concepts", id, ct);
            }

            stopwatch.Stop();
            _logger.LogInformation("Incremental sync: {Indexed} updated, {Deleted} removed in {Elapsed}ms", 
                indexed, deletedConcepts.Count, stopwatch.ElapsedMilliseconds);

            return new JobResultDto(true, null, new Dictionary<string, object> { ["indexed"] = indexed, ["deleted"] = deletedConcepts.Count }, stopwatch.Elapsed);
        }
        catch (Exception ex)
        {
            stopwatch.Stop();
            _logger.LogError(ex, "Incremental sync failed");
            return new JobResultDto(false, ex.Message, null, stopwatch.Elapsed);
        }
    }

    private IndexSettings GetConceptIndexSettings()
    {
        return new IndexSettings
        {
            NumberOfShards = 1,
            NumberOfReplicas = 1,
            Mappings = new Dictionary<string, object>
            {
                ["properties"] = new Dictionary<string, object>
                {
                    ["id"] = new { type = "keyword" },
                    ["title"] = new { type = "text", analyzer = "standard" },
                    ["description"] = new { type = "text", analyzer = "standard" },
                    ["track"] = new { type = "keyword" },
                    ["topic"] = new { type = "keyword" },
                    ["tags"] = new { type = "keyword" },
                    ["prerequisites"] = new { type = "keyword" },
                    ["difficulty"] = new { type = "keyword" },
                    ["estimatedMinutes"] = new { type = "integer" },
                    ["isPublished"] = new { type = "boolean" },
                    ["createdAt"] = new { type = "date" },
                    ["updatedAt"] = new { type = "date" }
                }
            }
        };
    }

    private async Task<ConceptSearchDocument?> BuildConceptDocumentAsync(string conceptId, CancellationToken ct)
    {
        using var scope = _serviceProvider.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<JobsDbContext>();

        var concept = await db.Concepts.FirstOrDefaultAsync(c => c.Id == conceptId, ct);
        return concept != null ? BuildConceptDocument(concept) : null;
    }

    private ConceptSearchDocument BuildConceptDocument(Concept concept)
    {
        return new ConceptSearchDocument
        {
            Id = concept.Id,
            Title = concept.Title,
            Description = concept.Description ?? "",
            Track = concept.Track,
            Topic = concept.Topic ?? "",
            Tags = concept.Tags ?? [],
            Prerequisites = concept.Prerequisites ?? [],
            Difficulty = concept.Difficulty ?? "beginner",
            EstimatedMinutes = concept.EstimatedMinutes,
            IsPublished = concept.IsPublished,
            CreatedAt = concept.CreatedAt,
            UpdatedAt = concept.UpdatedAt
        };
    }
}

public sealed record ConceptSearchDocument
{
    public string Id { get; set; } = "";
    public string Title { get; set; } = "";
    public string Description { get; set; } = "";
    public string Track { get; set; } = "";
    public string Topic { get; set; } = "";
    public string[] Tags { get; set; } = [];
    public string[] Prerequisites { get; set; } = [];
    public string Difficulty { get; set; } = "beginner";
    public int EstimatedMinutes { get; set; }
    public bool IsPublished { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public sealed class Concept
{
    public string Id { get; set; } = "";
    public string Title { get; set; } = "";
    public string? Description { get; set; }
    public string Track { get; set; } = "";
    public string? Topic { get; set; }
    public string[]? Tags { get; set; }
    public string[]? Prerequisites { get; set; }
    public string? Difficulty { get; set; }
    public int EstimatedMinutes { get; set; }
    public bool IsPublished { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}