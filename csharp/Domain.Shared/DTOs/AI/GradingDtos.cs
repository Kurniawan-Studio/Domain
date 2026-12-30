namespace Domain.Shared.DTOs.AI;

public sealed record SemanticGradeRequest(
    string ConceptId,
    string Question,
    string UserAnswer,
    string[] Keywords,
    string Context = ""
);

public sealed record SemanticGradeResponse(
    bool Passed,
    double Confidence,           // 0.0 - 1.0
    double SimilarityScore,      // cosine similarity
    string Feedback,             // LLM-generated feedback
    string[] MatchedConcepts,    // matched key concepts
    string[] MissingConcepts,    // missing key concepts
    TimeSpan ProcessingTime
);

public sealed record EmbeddingRequest(
    string[] Texts,
    string Model = "text-embedding-3-small"
);

public sealed record EmbeddingResponse(
    float[][] Vectors,
    int TokensUsed,
    TimeSpan ProcessingTime
);

public sealed record RAGQueryRequest(
    string Query,
    int TopK = 5,
    double MinScore = 0.7,
    string[]? FilterTags = null
);

public sealed record RAGQueryResponse(
    RAGDocument[] Documents,
    TimeSpan ProcessingTime
);

public sealed record RAGDocument(
    string Id,
    string Content,
    string Source,
    double Score,
    Dictionary<string, object> Metadata
);