# FinScan AI 🏄

Analizador hidrodinámico de quillas de surf con visión por IA.

## Estructura del proyecto

```
finscan/
├── api/
│   └── analyze.js        ← Serverless function (Vercel)
├── src/
│   ├── main.jsx
│   ├── App.jsx
│   └── index.css
├── index.html
├── package.json
├── vite.config.js
└── vercel.json
```

---

## Deploy en Vercel (5 minutos)

### 1. Subir a GitHub
```bash
git init
git add .
git commit -m "FinScan AI inicial"
# Crear repo en github.com, luego:
git remote add origin https://github.com/TU_USER/finscan.git
git push -u origin main
```

### 2. Importar en Vercel
1. Ir a [vercel.com](https://vercel.com) → **New Project**
2. Importar el repo de GitHub
3. Framework: **Vite** (lo detecta automático)
4. Click **Deploy**

### 3. Agregar la API Key de Anthropic
1. En el proyecto Vercel → **Settings** → **Environment Variables**
2. Agregar:
   - Name: `ANTHROPIC_API_KEY`
   - Value: `sk-ant-...` (tu key de [console.anthropic.com](https://console.anthropic.com))
3. **Redeploy** (Settings → Deployments → botón Redeploy)

### 4. Listo ✅
Tu app queda en `https://finscan-XXXXX.vercel.app`

---

## Dev local

```bash
npm install
npm run dev
```

Para que el proxy local funcione, también necesitás correr la función:
```bash
npm install -g vercel
vercel dev
```
O simplemente deployar en Vercel y probar desde ahí.

---

## Cómo usar la app

1. **Modo Foto**: sacás una foto al sketch de papel con la cámara
2. **Modo Dibujar**: dibujás la quilla con el dedo directamente
3. Tocás **Analizar Quilla**
4. La app muestra:
   - Simulación de flujo hidro con streamlines, zonas P+/P−, vectores Lift/Drag
   - Métricas: Aspect Ratio, L/D, Sweep LE/TE, altura, base
   - Descripción técnica de geometría, flujo y presiones
   - Recomendaciones priorizadas (ALTA / MEDIA / BAJA)
