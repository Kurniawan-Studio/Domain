namespace Domain.Shared.Configuration;

public sealed class AISettings
{
    public const string SectionName = "AI";

    public string Provider { get; set; } = "OpenAI"; // OpenAI, AzureOpenAI, Ollama
    public string ApiKey { get; set; } = string.Empty;
    public string BaseUrl { get; set; } = "https://api.openai.com/v1";
    public string EmbeddingModel { get; set; } = "text-embedding-3-small";
    public string ChatModel { get; set; } = "gpt-4o-mini";
    public int MaxTokens { get; set; } = 500;
    public double Temperature { get; set; } = 0.1;
    public int TimeoutSeconds { get; set; } = 30;
    public bool EnableSemanticGrading { get; set; } = true;
    public double SemanticThreshold { get; set; } = 0.75;
}