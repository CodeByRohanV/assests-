$baseUrl = 'http://127.0.0.1:8084'
$headers = @{ 'Content-Type' = 'application/json'; 'X-Tenant-ID' = 'rohan-local-dev' }
$res = Invoke-RestMethod -Uri "$baseUrl/api/assets" -Headers $headers -Method GET
$list = if ($res.content) { $res.content } else { $res }
$latest = $list[-1]
$latest | ConvertTo-Json -Depth 2
