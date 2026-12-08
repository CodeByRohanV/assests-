try {
    $be = (Invoke-WebRequest -Uri 'http://127.0.0.1:8084/api/assets/categories' -Method GET -TimeoutSec 3).StatusCode
    Write-Host "Backend on 8084: $be (RUNNING)" -ForegroundColor Green
} catch {
    Write-Host "Backend on 8084: DOWN ($($_.Exception.Message))" -ForegroundColor Red
}

try {
    $fe = (Invoke-WebRequest -Uri 'http://127.0.0.1:3004' -Method GET -TimeoutSec 3).StatusCode
    Write-Host "Frontend on 3004: $fe (RUNNING)" -ForegroundColor Green
} catch {
    Write-Host "Frontend on 3004: DOWN ($($_.Exception.Message))" -ForegroundColor Red
}
