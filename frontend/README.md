# Scaloz Asset Inventory - Frontend

This is the React frontend application for the **Scaloz Asset Inventory Portal**.

---

## 🚀 Quick Start

### 1. Prerequisites
- **Node.js** (v18+ recommended)
- **npm** (v9+ recommended)

---

### 2. Environment Setup
The environment file `.env` is already configured for local development:
```env
PORT=3002
BROWSER=none
REACT_APP_API_BASE_URL=http://localhost:8082/api
```
If `.env` does not exist, copy from `.env.example`:
```bash
cp .env.example .env
```

---

### 3. Installation & Running

From the `frontend/` directory:

```bash
# 1. Install dependencies (if needed)
npm install

# 2. Start development server (runs on http://localhost:3002)
npm start
```

---

### 4. Available Scripts

| Command | Description |
|---|---|
| `npm start` | Starts the React development server on port 3002 |
| `npm run build` | Builds the production bundle to `frontend/build/` |
| `npm test` | Runs the test suite |
| `npm run test:coverage` | Runs tests with coverage report |
| `npm run backend:dev` | Runs the Spring Boot backend (`../backend`) via Maven |
