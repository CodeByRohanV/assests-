$baseUrl = 'http://127.0.0.1:8084'
$headers = @{ 'Content-Type' = 'application/json'; 'X-Tenant-ID' = 'rohan-local-dev' }
$res = Invoke-RestMethod -Uri "$baseUrl/api/assets?search=Lenovo" -Headers $headers -Method GET
$items = if ($res.content) { $res.content } else { $res }
Write-Host "Found Lenovo assets in DB: $($items.Count)"
foreach ($item in $items) {
    Write-Host "Asset Tag: $($item.assetTag), Model: $($item.assetModelName), Serial: $($item.serialNumber), Location: $($item.location)"
}
