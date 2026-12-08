$baseUrl = 'http://127.0.0.1:8084'
$headers = @{
    'Content-Type' = 'application/json'
    'X-Tenant-ID'  = 'rohan-local-dev'
}

Write-Host "=== 1. Testing Validation Endpoint ===" -ForegroundColor Cyan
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
    },
    @{
        'Category' = 'Hardware'
        'Asset Model Name' = 'Dell Precision 5570 Dup'
        'Configurations' = 'Core i7, 16GB RAM'
        'Serial Number' = 'SN-IMPORT-VAL-001'
        'Location' = 'Headquarters'
        'Ownership Model' = 'Company Owned'
        'Asset Status' = 'In_Stock'
    },
    @{
        'Category' = ''
        'Asset Model Name' = 'Missing Category Model'
        'Configurations' = '8GB RAM'
        'Serial Number' = 'SN-IMPORT-VAL-002'
        'Location' = 'Headquarters'
        'Ownership Model' = 'Company Owned'
        'Asset Status' = 'In_Stock'
    }
)

$valPayload = @{
    rows = $rows
    options = @{
        autoGenerateAssetTag = $true
        updateExistingBySerial = $false
        skipInvalidRows = $true
    }
} | ConvertTo-Json -Depth 6

$valRes = Invoke-RestMethod -Uri "$baseUrl/api/assets/import/validate" -Headers $headers -Method POST -Body $valPayload
Write-Host "Total Rows: $($valRes.totalRows)"
Write-Host "Valid Rows: $($valRes.validRows)"
Write-Host "Warning Rows: $($valRes.warningRows)"
Write-Host "Error Rows: $($valRes.errorRows)"
Write-Host "Create Count: $($valRes.createCount)"
Write-Host "Update Count: $($valRes.updateCount)"

foreach ($r in $valRes.rows) {
    Write-Host "Row $($r.rowIndex): Status=$($r.status), Action=$($r.action), Issues=$($r.issues -join '; ')"
}

Write-Host "`n=== 2. Testing Execution Endpoint (Create New Asset) ===" -ForegroundColor Cyan
$uniqueSerial = "SN-AUTO-IMP-" + (Get-Random -Minimum 10000 -Maximum 99999)
$execRows = @(
    @{
        'Category' = 'Hardware'
        'Asset Model Name' = 'Lenovo ThinkPad P1 Gen 5'
        'Configurations' = 'i7-12800H, 32GB RAM, RTX A2000'
        'Serial Number' = $uniqueSerial
        'Location' = 'Headquarters'
        'Ownership Model' = 'Company Owned'
        'Asset Status' = 'In_Stock'
        'Price' = '120000'
    }
)

$execPayload = @{
    fileName = 'test_assets.xlsx'
    fileType = 'EXCEL'
    fileSize = 15360
    rows = $execRows
    options = @{
        autoGenerateAssetTag = $true
        updateExistingBySerial = $false
        skipInvalidRows = $true
    }
} | ConvertTo-Json -Depth 6

$execRes = Invoke-RestMethod -Uri "$baseUrl/api/assets/import/execute?userId=ADMIN" -Headers $headers -Method POST -Body $execPayload
Write-Host "Batch ID: $($execRes.batchId)"
Write-Host "Total Processed: $($execRes.totalProcessed)"
Write-Host "Created Count: $($execRes.createdCount)"
Write-Host "Updated Count: $($execRes.updatedCount)"
Write-Host "Skipped Count: $($execRes.skippedCount)"
Write-Host "Failed Count: $($execRes.failedCount)"
Write-Host "Message: $($execRes.message)"
Write-Host "Created Asset Tags: $($execRes.createdAssetTags -join ', ')"

Write-Host "`n=== 3. Testing Execution Endpoint (Update Existing Asset) ===" -ForegroundColor Cyan
$updateRows = @(
    @{
        'Category' = 'Hardware'
        'Asset Model Name' = 'Lenovo ThinkPad P1 Gen 5 (Updated)'
        'Configurations' = 'i7-12800H, 64GB RAM, RTX A2000'
        'Serial Number' = $uniqueSerial
        'Location' = 'Branch Office'
        'Ownership Model' = 'Company Owned'
        'Asset Status' = 'In_Stock'
        'Price' = '125000'
    }
)

$updatePayload = @{
    fileName = 'test_update.xlsx'
    fileType = 'EXCEL'
    fileSize = 15360
    rows = $updateRows
    options = @{
        autoGenerateAssetTag = $true
        updateExistingBySerial = $true
        skipInvalidRows = $true
    }
} | ConvertTo-Json -Depth 6

$updateRes = Invoke-RestMethod -Uri "$baseUrl/api/assets/import/execute?userId=ADMIN" -Headers $headers -Method POST -Body $updatePayload
Write-Host "Update Batch ID: $($updateRes.batchId)"
Write-Host "Total Processed: $($updateRes.totalProcessed)"
Write-Host "Created Count: $($updateRes.createdCount)"
Write-Host "Updated Count: $($updateRes.updatedCount)"
Write-Host "Message: $($updateRes.message)"

Write-Host "`n=== 4. Testing Import History Retrieval ===" -ForegroundColor Cyan
$history = Invoke-RestMethod -Uri "$baseUrl/api/assets/import/history" -Headers $headers -Method GET
Write-Host "Total History Records: $($history.Count)"
if ($history.Count -gt 0) {
    $latest = $history[0]
    Write-Host "Latest ID: $($latest.id), Batch: $($latest.batchId), File: $($latest.fileName), Status: $($latest.status), Created: $($latest.createdCount), Updated: $($latest.updatedCount)"
    
    Write-Host "`n=== 5. Testing Import History Detail Endpoint ===" -ForegroundColor Cyan
    $detail = Invoke-RestMethod -Uri "$baseUrl/api/assets/import/history/$($latest.id)" -Headers $headers -Method GET
    Write-Host "Detail ID: $($detail.id), Batch ID: $($detail.batchId), Status: $($detail.status), Summary: $($detail.summaryMessage)"
}
