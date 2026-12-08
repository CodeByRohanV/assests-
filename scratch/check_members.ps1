$baseUrl = 'http://127.0.0.1:8084'
$headers = @{ 'Content-Type' = 'application/json'; 'X-Tenant-ID' = 'rohan-local-dev' }
$res = Invoke-RestMethod -Uri "$baseUrl/api/assets" -Headers $headers -Method GET
Write-Host "Type: $($res.GetType().FullName)"
if ($res.content) {
    Write-Host "Page content count: $($res.content.Count)"
    $res.content[0] | Get-Member -MemberType NoteProperty | Select-Object -ExpandProperty Name
} else {
    Write-Host "Array count: $($res.Count)"
    $res[0] | Get-Member -MemberType NoteProperty | Select-Object -ExpandProperty Name
}
