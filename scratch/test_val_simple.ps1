$baseUrl = 'http://127.0.0.1:8084'
$headers = @{ 'Content-Type' = 'application/json'; 'X-Tenant-ID' = 'rohan-local-dev' }
$rows = @(
    @{
        'Category' = 'Hardware'
        'Asset Model Name' = 'Dell Precision 5570'
        'Configurations' = 'Core i9, 32GB RAM, 1TB SSD'
        'Serial Number' = 'SN-IMPORT-VAL-001'
        'Location' = 'Headquarters'
        'Ownership Model' = 'Company Owned'
        'Asset Status' = 'In_Stock'
        'Price' = '85000'
    }
)
$valPayload = @{ rows = $rows; options = @{ autoGenerateAssetTag = $true; updateExistingBySerial = $false; skipInvalidRows = $true } } | ConvertTo-Json -Depth 5
$valRes = Invoke-RestMethod -Uri "$baseUrl/api/assets/import/validate" -Headers $headers -Method POST -Body $valPayload
Write-Host "Total Rows: $($valRes.totalRows)"
Write-Host "Valid Rows: $($valRes.validRows)"
Write-Host "Will Create Count: $($valRes.willCreateCount)"
Write-Host "Can Proceed: $($valRes.canProceed)"
