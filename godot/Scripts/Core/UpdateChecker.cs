using System;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Godot;

namespace CraftBase.Core;

public sealed partial class UpdateChecker : Node
{
    private const string ApiUrl = "https://api.github.com/repos/stikech/craft-raider/releases/tags/latest";
    private const string FallbackApkUrl = "https://github.com/stikech/craft-raider/releases/download/latest/craft-base.apk";
    private HttpRequest? _req;

    public event Action<string, string>? UpdateAvailable;

    public override void _Ready()
    {
        if (string.Equals(BuildInfo.Version, "dev", StringComparison.Ordinal)) return;
        _req = new HttpRequest();
        AddChild(_req);
        _req.RequestCompleted += OnRequestCompleted;
        string[] headers = { "User-Agent: CraftBase-Godot" };
        _req.Request(ApiUrl, headers);
    }

    private void OnRequestCompleted(long result, long responseCode, string[] headers, byte[] body)
    {
        if (result != (long)HttpRequest.Result.Success || responseCode != 200) return;
        try
        {
            string json = Encoding.UTF8.GetString(body);
            using var doc = JsonDocument.Parse(json);
            var root = doc.RootElement;
            string releaseBody = root.TryGetProperty("body", out var b) ? (b.GetString() ?? "") : "";
            var m = Regex.Match(releaseBody, @"version:([a-f0-9]{6,12})", RegexOptions.IgnoreCase);
            if (!m.Success) return;
            string remoteVer = m.Groups[1].Value;
            if (!string.Equals(remoteVer, BuildInfo.Version, StringComparison.OrdinalIgnoreCase))
            {
                string apkUrl = FallbackApkUrl;
                if (root.TryGetProperty("assets", out var assets) && assets.ValueKind == JsonValueKind.Array)
                {
                    foreach (var asset in assets.EnumerateArray())
                    {
                        string name = asset.TryGetProperty("name", out var n) ? (n.GetString() ?? "") : "";
                        if (name.EndsWith(".apk", StringComparison.OrdinalIgnoreCase) &&
                            asset.TryGetProperty("browser_download_url", out var u))
                        {
                            apkUrl = u.GetString() ?? FallbackApkUrl;
                            break;
                        }
                    }
                }
                UpdateAvailable?.Invoke(apkUrl, remoteVer);
            }
        }
        catch
        {
            // Ignore network parsing failures
        }
    }
}
