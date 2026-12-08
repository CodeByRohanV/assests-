$baseUrl = 'http://127.0.0.1:8084'
$headers = @{ 'Content-Type' = 'application/json'; 'X-Tenant-ID' = 'rohan-local-dev' }
$res = Invoke-RestMethod -Uri "$baseUrl/api/assets" -Headers $headers -Method GET
$res[0] | Format-List *
