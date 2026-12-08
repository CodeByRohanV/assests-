/**
 * Local-dev-only script to reset categories to the enterprise template
 * while remapping existing local assets safely.
 *
 * Usage: npm run categories:reset-dev
 */
const fs = require('fs');
const path = require('path');

if (process.env.NODE_ENV === 'production') {
    console.error('REFUSED: categories:reset-dev cannot run when NODE_ENV=production.');
    process.exit(1);
}

// Read backend application.yml to verify local DB before proceeding
const appYmlPath = path.resolve(__dirname, '../../backend/src/main/resources/application.yml');
const appYml = fs.existsSync(appYmlPath) ? fs.readFileSync(appYmlPath, 'utf8') : '';
if (!appYml.includes('localhost') && !appYml.includes('127.0.0.1')) {
    console.error('REFUSED: Backend datasource in application.yml is not local.');
    process.exit(1);
}

const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:8085/api';
const token = process.env.DEV_JWT_TOKEN;

if (!token) {
    console.log('Set DEV_JWT_TOKEN=<your_bearer_token> and run: npm run categories:reset-dev');
    console.log(`Target endpoint: POST ${apiUrl}/assets/categories/reset-dev`);
    process.exit(0);
}

(async () => {
    const res = await fetch(`${apiUrl}/assets/categories/reset-dev`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({})
    });
    const data = await res.json();
    if (!res.ok) {
        console.error('Reset failed:', data);
        process.exit(1);
    }
    if (data.status === 'UNMAPPED') {
        console.log('Unmapped categories found. No changes made. Please map:');
        (data.unmappedCategories || []).forEach(c => console.log(' -', c));
        process.exit(1);
    }
    console.log('Categories reset complete:');
    console.log(` - Categories removed: ${data.categoriesRemoved}`);
    console.log(` - Assets remapped:    ${data.assetsRemapped}`);
    console.log(` - Categories created: ${data.categoriesCreated}`);
})();
