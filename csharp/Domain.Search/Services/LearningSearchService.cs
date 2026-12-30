using Domain.Shared.Services.Search;
using Microsoft.Extensions.Logging;

namespace Domain.Search.Services;

public sealed class LearningSearchService : ILearningSearchService
{
    private readonly ISearchService _searchService;
    private readonly ILogger<LearningSearchService> _logger;

    public LearningSearchService(
        ISearchService searchService,
        ILogger<LearningSearchService> logger)
    {
        _searchService = searchService;
        _logger = logger;
    }

    public async Task<SearchResponse> SearchConceptsAsync(string query, string? trackId = null, string[]? tags = null, int limit = 20, CancellationToken ct = default)
    {
        var filters = new Dictionary<string, string[]>();
        
        if (!string.IsNullOrEmpty(trackId))
            filters["track"] = new[] { trackId };
        
        if (tags?.Length > 0)
            filters["tags"] = tags;

        var request = new SearchRequest
        {
            Query = query,
            Indices = new[] { "concepts" },
            Limit = limit,
            Filters = filters.Count > 0 ? filters : null,
            Highlight = true,
            HighlightFields = new[] { "title", "description" }
        };

        return await _searchService.SearchAsync(request, ct);
    }

    public async Task<SearchResponse> SearchUserProgressAsync(string userId, string query, int limit = 20, CancellationToken ct = default)
    {
        // Search user's own progress, attempts, notes
        var request = new SearchRequest
        {
            Query = query,
            Indices = new[] { "user-progress", "user-notes" },
            Limit = limit,
            Filters = new Dictionary<string, string[]> { { "userId", new[] { userId } } }
        };

        return await _searchService.SearchAsync(request, ct);
    }

    public async Task<SearchResponse> FindSimilarConceptsAsync(string conceptId, int limit = 10, CancellationToken ct = default)
    {
        // Get concept first, then search by its tags/topic
        // This is a placeholder - real implementation would fetch concept then search
        var request = new SearchRequest
        {
            Query = "",
            Indices = new[] { "concepts" },
            Limit = limit,
            Filters = new Dictionary<string, string[]> { { "prerequisites", new[] { conceptId } } }
        };

        return await _searchService.SearchAsync(request, ct);
    }

    public async Task<SearchResponse> SearchByPrerequisitesAsync(string[] prerequisiteIds, int limit = 20, CancellationToken ct = default)
    {
        var request = new SearchRequest
        {
            Query = "",
            Indices = new[] { "concepts" },
            Limit = limit,
            Filters = new Dictionary<string, string[]> { { "prerequisites", prerequisiteIds } }
        };

        return await _searchService.SearchAsync(request, ct);
    }

    // Delegate to base search service
    public Task<SearchResponse> SearchAsync(SearchRequest request, CancellationToken ct = default)
        => _searchService.SearchAsync(request, ct);

    public Task<SearchSuggestionResponse> GetSuggestionsAsync(string query, int limit = 10, CancellationToken ct = default)
        => _searchService.GetSuggestionsAsync(query, limit, ct);

    public Task<bool> IndexDocumentAsync<T>(string indexName, T document, CancellationToken ct = default) where T : class
        => _searchService.IndexDocumentAsync(indexName, document, ct);

    public Task<bool> DeleteDocumentAsync(string indexName, string documentId, CancellationToken ct = default)
        => _searchService.DeleteDocumentAsync(indexName, documentId, ct);

    public Task<bool> BulkIndexAsync<T>(string indexName, IEnumerable<T> documents, CancellationToken ct = default) where T : class
        => _searchService.BulkIndexAsync(indexName, documents, ct);

    public Task<IndexStats> GetIndexStatsAsync(string indexName, CancellationToken ct = default)
        => _searchService.GetIndexStatsAsync(indexName, ct);

    public Task<bool> CreateIndexAsync(string indexName, IndexSettings settings, CancellationToken ct = default)
        => _searchService.CreateIndexAsync(indexName, settings, ct);

    public Task<bool> UpdateIndexSettingsAsync(string indexName, IndexSettings settings, CancellationToken ct = default)
        => _searchService.UpdateIndexSettingsAsync(indexName, settings, ct);
}