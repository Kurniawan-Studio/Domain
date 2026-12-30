using Domain.Shared.Services.Search;
using Meilisearch;
using Microsoft.Extensions.Logging;

namespace Domain.Search.Services;

public sealed class MeilisearchService : ISearchService
{
    private readonly MeilisearchClient _client;
    private readonly ILogger<MeilisearchService> _logger;

    public MeilisearchService(
        MeilisearchClient client,
        ILogger<MeilisearchService> logger)
    {
        _client = client;
        _logger = logger;
    }

    public async Task<SearchResponse> SearchAsync(SearchRequest request, CancellationToken ct = default)
    {
        var stopwatch = System.Diagnostics.Stopwatch.StartNew();
        
        try
        {
            var indexName = request.Indices?.FirstOrDefault() ?? "concepts";
            var index = _client.Index(indexName);
            
            var searchQuery = new SearchQuery
            {
                Query = request.Query ?? "",
                Limit = request.Limit,
                Offset = request.Offset,
                Filter = BuildFilter(request.Filters),
                Sort = BuildSort(request.Sort),
                ShowMatches = request.Highlight,
                AttributesToHighlight = request.HighlightFields?.Length > 0 ? request.HighlightFields : null
            };

            var response = await index.SearchAsync<dynamic>(searchQuery, ct);
            
            stopwatch.Stop();

            var hits = response.Hits.Select(h => new SearchHit(
                Index: indexName,
                Id: h["id"]?.ToString() ?? "",
                Score: (double?)h["_rankingScore"] ?? 0,
                Source: h.ToDictionary(kvp => kvp.Key, kvp => (object?)kvp.Value),
                Highlights: h["_formatted"] != null 
                    ? ((Dictionary<string, object>)h["_formatted"]).ToDictionary(kvp => kvp.Key, kvp => new[] { kvp.Value.ToString() })
                    : null
            )).ToArray();

            var facets = response.FacetDistribution?.ToDictionary(
                kvp => kvp.Key, 
                kvp => kvp.Value.Sum(f => (long)f.Value)) ?? new();

            return new SearchResponse(hits, response.TotalHits, stopwatch.Elapsed, facets);
        }
        catch (Exception ex)
        {
            stopwatch.Stop();
            _logger.LogError(ex, "Meilisearch search failed");
            return new SearchResponse(Array.Empty<SearchHit>(), 0, stopwatch.Elapsed);
        }
    }

    public async Task<SearchSuggestionResponse> GetSuggestionsAsync(string query, int limit = 10, CancellationToken ct = default)
    {
        try
        {
            var index = _client.Index("concepts");
            var response = await index.SearchAsync(new SearchQuery
            {
                Query = query,
                Limit = limit,
                AttributesToRetrieve = new[] { "title" },
                Filter = "isPublished = true"
            }, ct);

            var suggestions = response.Hits
                .Select(h => h["title"]?.ToString())
                .Where(t => !string.IsNullOrEmpty(t))
                .Distinct()
                .Take(limit)
                .ToArray();

            return new SearchSuggestionResponse(suggestions!, TimeSpan.Zero);
        }
        catch
        {
            return new SearchSuggestionResponse(Array.Empty<string>(), TimeSpan.Zero);
        }
    }

    public async Task<bool> IndexDocumentAsync<T>(string indexName, T document, CancellationToken ct = default) where T : class
    {
        try
        {
            var index = _client.Index(indexName);
            await index.AddDocumentsAsync(new[] { document }, ct);
            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to index document in {Index}", indexName);
            return false;
        }
    }

    public async Task<bool> DeleteDocumentAsync(string indexName, string documentId, CancellationToken ct = default)
    {
        try
        {
            var index = _client.Index(indexName);
            await index.DeleteDocumentAsync(documentId, ct);
            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to delete document {Id} from {Index}", documentId, indexName);
            return false;
        }
    }

    public async Task<bool> BulkIndexAsync<T>(string indexName, IEnumerable<T> documents, CancellationToken ct = default) where T : class
    {
        try
        {
            var index = _client.Index(indexName);
            var docs = documents.ToList();
            
            // Meilisearch handles batches internally
            await index.AddDocumentsAsync(docs, ct);
            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Bulk index failed for {Index}", indexName);
            return false;
        }
    }

    public async Task<IndexStats> GetIndexStatsAsync(string indexName, CancellationToken ct = default)
    {
        try
        {
            var index = _client.Index(indexName);
            var stats = await index.GetStatsAsync(ct);
            
            return new IndexStats(
                IndexName: indexName,
                DocumentCount: stats.NumberOfDocuments,
                StoreSizeBytes: stats.Size,
                IndexSizeBytes: stats.Size,
                IsOpen: true);
        }
        catch
        {
            return new IndexStats(indexName, 0, 0, 0, false);
        }
    }

    public async Task<bool> CreateIndexAsync(string indexName, IndexSettings settings, CancellationToken ct = default)
    {
        try
        {
            var index = _client.Index(indexName);
            
            // Check if exists
            try
            {
                await index.GetStatsAsync(ct);
                return true; // Already exists
            }
            catch (MeilisearchApiException ex) when (ex.StatusCode == 404)
            {
                // Create new
                await _client.CreateIndexAsync(new CreateIndexRequest(indexName)
                {
                    PrimaryKey = "id"
                }, ct);
            }

            // Update settings
            await index.UpdateSettingsAsync(new IndexSettings
            {
                SearchableAttributes = new[] { "title", "description", "tags", "content" },
                FilterableAttributes = new[] { "track", "topic", "difficulty", "isPublished" },
                SortableAttributes = new[] { "createdAt", "updatedAt", "estimatedMinutes" },
                RankingRules = new[]
                {
                    "words",
                    "typo",
                    "proximity",
                    "attribute",
                    "sort",
                    "exactness"
                }
            }, ct);

            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to create index {Index}", indexName);
            return false;
        }
    }

    public async Task<bool> UpdateIndexSettingsAsync(string indexName, IndexSettings settings, CancellationToken ct = default)
    {
        try
        {
            var index = _client.Index(indexName);
            await index.UpdateSettingsAsync(settings, ct);
            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to update index settings for {Index}", indexName);
            return false;
        }
    }

    private string? BuildFilter(Dictionary<string, string[]>? filters)
    {
        if (filters == null || filters.Count == 0) return null;
        
        return string.Join(" AND ", filters.Select(f => $"{f.Key} IN [{string.Join(", ", f.Value.Select(v => $"\"{v}\""))}]"));
    }

    private string[]? BuildSort(SearchSort[]? sorts)
    {
        if (sorts == null || sorts.Length == 0) return null;
        
        return sorts.Select(s => $"{s.Field}:{(s.Order == SortOrder.Asc ? "asc" : "desc")}").ToArray();
    }
}