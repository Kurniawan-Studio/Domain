using Domain.Shared.Services.Search;
using Elastic.Clients.Elasticsearch;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Domain.Search.Services;

public sealed class ElasticsearchService : ISearchService
{
    private readonly ElasticsearchClient _client;
    private readonly ILogger<ElasticsearchService> _logger;

    public ElasticsearchService(
        ElasticsearchClient client,
        ILogger<ElasticsearchService> logger)
    {
        _client = client;
        _logger = logger;
    }

    public async Task<SearchResponse> SearchAsync(SearchRequest request, CancellationToken ct = default)
    {
        var stopwatch = System.Diagnostics.Stopwatch.StartNew();
        
        try
        {
            var searchRequest = BuildSearchRequest(request);
            var response = await _client.SearchAsync<dynamic>(searchRequest, ct);
            
            stopwatch.Stop();
            
            if (!response.IsValidResponse)
            {
                _logger.LogError("Elasticsearch search failed: {Error}", response.ElasticsearchServerError?.Error);
                return new SearchResponse(Array.Empty<SearchHit>(), 0, stopwatch.Elapsed);
            }

            var hits = response.Hits?.Select(h => new SearchHit(
                Index: h.Index ?? "",
                Id: h.Id ?? "",
                Score: h.Score ?? 0,
                Source: h.Source?.ToDictionary(kvp => kvp.Key, kvp => (object)kvp.Value) ?? new(),
                Highlights: h.Highlight?.ToDictionary(kvp => kvp.Key, kvp => kvp.Value.Select(v => v.ToString()).ToArray())
            )).ToArray() ?? Array.Empty<SearchHit>();

            var total = response.Total?.Value ?? 0;
            var facets = response.Aggregations?.ToDictionary(
                kvp => kvp.Key, 
                kvp => (long)(kvp.Value as BucketAggregate)?.Buckets?.Sum(b => (b as Bucket)?.DocCount ?? 0) ?? 0);

            return new SearchResponse(hits, total, stopwatch.Elapsed, facets);
        }
        catch (Exception ex)
        {
            stopwatch.Stop();
            _logger.LogError(ex, "Elasticsearch search failed");
            return new SearchResponse(Array.Empty<SearchHit>(), 0, stopwatch.Elapsed);
        }
    }

    public async Task<SearchSuggestionResponse> GetSuggestionsAsync(string query, int limit = 10, CancellationToken ct = default)
    {
        try
        {
            var response = await _client.SearchAsync<dynamic>(s => s
                .Index("concepts")
                .Size(0)
                .Suggest(su => su.Completion("concept-suggest", c => c
                    .Field("suggest")
                    .Prefix(query)
                    .Size(limit)
                    .Fuzzy(f => f.Fuzziness("AUTO")))
                ), ct);

            var suggestions = response.Suggest?["concept-suggest"]?.FirstOrDefault()?.Options
                .Select(o => o.Text)
                .ToArray() ?? Array.Empty<string>();

            return new SearchSuggestionResponse(suggestions, TimeSpan.Zero);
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
            var response = await _client.IndexAsync(document, i => i.Index(indexName).Refresh(Refresh.True), ct);
            return response.IsValidResponse;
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
            var response = await _client.DeleteAsync(indexName, documentId, ct);
            return response.IsValidResponse;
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
            var ops = documents.Select(d => new BulkIndexOperation<T>(d)).ToList();
            var response = await _client.BulkAsync(b => b.Index(indexName).Operations(ops), ct);
            return response.IsValidResponse;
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
            var response = await _client.Indices.StatsAsync(indexName, ct);
            var indexStats = response.Indices?.Values.FirstOrDefault();
            
            return new IndexStats(
                IndexName: indexName,
                DocumentCount: indexStats?.Total?.Docs?.Count ?? 0,
                StoreSizeBytes: indexStats?.Total?.Store?.SizeInBytes ?? 0,
                IndexSizeBytes: indexStats?.Total?.Store?.SizeInBytes ?? 0,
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
            var mappings = new Dictionary<string, object>();
            if (settings.Mappings != null)
            {
                foreach (var kvp in settings.Mappings)
                {
                    mappings[kvp.Key] = kvp.Value;
                }
            }

            var response = await _client.Indices.CreateAsync(indexName, c => c
                .Settings(s => s
                    .NumberOfShards(settings.NumberOfShards)
                    .NumberOfReplicas(settings.NumberOfReplicas)
                    .Analysis(settings.Analysis != null ? new Analysis() : null))
                .Mappings(m => 
                {
                    if (settings.Mappings != null)
                    {
                        foreach (var kvp in settings.Mappings)
                        {
                            m.Properties(kvp.Key, p => MapProperties(p, kvp.Value));
                        }
                    }
                }), ct);

            return response.IsValidResponse;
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
            var response = await _client.Indices.UpdateSettingsAsync(indexName, s => s
                .NumberOfReplicas(settings.NumberOfReplicas), ct);
            return response.IsValidResponse;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to update index settings for {Index}", indexName);
            return false;
        }
    }

    private SearchRequest BuildSearchRequest(SearchRequest request)
    {
        return new SearchRequest(request.Indices?.ToArray())
        {
            Query = BuildQuery(request),
            Size = request.Limit,
            From = request.Offset,
            Sort = BuildSort(request.Sort),
            Highlight = request.Highlight ? new Highlight
            {
                Fields = request.HighlightFields?.ToDictionary(f => f, f => new HighlightField()) ?? new()
            } : null,
            Aggregations = request.Filters?.ToDictionary(
                f => f.Key, 
                f => new Aggregation { Terms = new TermsAggregation { Field = f.Key } })
        };
    }

    private Query? BuildQuery(SearchRequest request)
    {
        var queries = new List<Query>();

        // Main query
        if (!string.IsNullOrWhiteSpace(request.Query))
        {
            queries.Add(new Query
            {
                MultiMatch = new MultiMatchQuery
                {
                    Query = request.Query,
                    Fields = new[] { "title^3", "description^2", "tags", "content" },
                    Type = TextQueryType.BestFields,
                    Fuzziness = "AUTO"
                }
            });
        }
        else
        {
            queries.Add(new Query { MatchAll = new MatchAllQuery() });
        }

        // Filters
        if (request.Filters != null)
        {
            foreach (var filter in request.Filters)
            {
                queries.Add(new Query
                {
                    Terms = new TermsQuery
                    {
                        Field = filter.Key,
                        Values = filter.Value.Select(v => (FieldValue)v).ToArray()
                    }
                });
            }
        }

        return queries.Count == 1 ? queries[0] : new Query { Bool = new BoolQuery { Must = queries } };
    }

    private ICollection<SortOptions>? BuildSort(SearchSort[]? sorts)
    {
        if (sorts == null || sorts.Length == 0) return null;
        
        return sorts.Select(s => new SortOptions
        {
            Field = new Field(s.Field),
            Order = s.Order == SortOrder.Asc ? SortOrder.Asc : SortOrder.Desc
        }).ToList();
    }

    private void MapProperties(PropertiesDescriptor p, object mapping)
    {
        // Simplified - in real implementation would map properly
        // This is a placeholder for the actual mapping logic
    }
}