namespace Domain.Shared.Services.Search;

public interface ISearchService
{
    Task<SearchResponse> SearchAsync(SearchRequest request, CancellationToken ct = default);
    Task<SearchSuggestionResponse> GetSuggestionsAsync(string query, int limit = 10, CancellationToken ct = default);
    Task<bool> IndexDocumentAsync<T>(string indexName, T document, CancellationToken ct = default) where T : class;
    Task<bool> DeleteDocumentAsync(string indexName, string documentId, CancellationToken ct = default);
    Task<bool> BulkIndexAsync<T>(string indexName, IEnumerable<T> documents, CancellationToken ct = default) where T : class;
    Task<IndexStats> GetIndexStatsAsync(string indexName, CancellationToken ct = default);
    Task<bool> CreateIndexAsync(string indexName, IndexSettings settings, CancellationToken ct = default);
    Task<bool> UpdateIndexSettingsAsync(string indexName, IndexSettings settings, CancellationToken ct = default);
}

public sealed record SearchRequest(
    string Query,
    string[]? Indices = null,
    int Limit = 20,
    int Offset = 0,
    Dictionary<string, string[]>? Filters = null,
    SearchSort[]? Sort = null,
    bool Highlight = true,
    string[]? HighlightFields = null
);

public sealed record SearchSort(
    string Field,
    SortOrder Order = SortOrder.Desc
);

public enum SortOrder
{
    Asc,
    Desc
}

public sealed record SearchResponse(
    SearchHit[] Hits,
    long TotalHits,
    TimeSpan Took,
    Dictionary<string, long>? Facets = null
);

public sealed record SearchHit(
    string Index,
    string Id,
    double Score,
    Dictionary<string, object> Source,
    Dictionary<string, string[]>? Highlights = null
);

public sealed record SearchSuggestionResponse(
    string[] Suggestions,
    TimeSpan Took
);

public sealed record IndexSettings(
    int NumberOfShards = 1,
    int NumberOfReplicas = 1,
    Dictionary<string, object>? Analysis = null,
    Dictionary<string, object>? Mappings = null
);

public sealed record IndexStats(
    string IndexName,
    long DocumentCount,
    long StoreSizeBytes,
    long IndexSizeBytes,
    bool IsOpen
);

// Specialized search for learning content
public interface ILearningSearchService : ISearchService
{
    Task<SearchResponse> SearchConceptsAsync(string query, string? trackId = null, string[]? tags = null, int limit = 20, CancellationToken ct = default);
    Task<SearchResponse> SearchUserProgressAsync(string userId, string query, int limit = 20, CancellationToken ct = default);
    Task<SearchResponse> FindSimilarConceptsAsync(string conceptId, int limit = 10, CancellationToken ct = default);
    Task<SearchResponse> SearchByPrerequisitesAsync(string[] prerequisiteIds, int limit = 20, CancellationToken ct = default);
}