<div align="center">

<img src="static/og-image.png" alt="GiftMatch — Intercambio de Amigos Secretos" width="760" />

<br />

# GiftMatch

**Organiza intercambios de Amigos Secretos con sorteos privados, sobre lacrado interactivo, listas de deseos y recordatorios automáticos.**

[![Svelte 5](https://img.shields.io/badge/Svelte-5-FF3E00?style=for-the-badge&logo=svelte&logoColor=white)](https://svelte.dev/)
[![SvelteKit](https://img.shields.io/badge/SvelteKit-3-FF3E00?style=for-the-badge&logo=svelte&logoColor=white)](https://svelte.dev/docs/kit)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Firebase](https://img.shields.io/badge/Firebase-Auth_%26_Firestore-DD2C00?style=for-the-badge&logo=firebase&logoColor=white)](https://firebase.google.com/)
[![Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://vercel.com/)
[![pnpm](https://img.shields.io/badge/Package_Manager-pnpm-F69220?style=for-the-badge&logo=pnpm&logoColor=white)](https://pnpm.io/)

[Características](#-características-principales) · [Arquitectura](#-arquitectura) · [Instalación](#-instalación-local) · [Variables de entorno](#-variables-de-entorno) · [Despliegue](#-despliegue-en-vercel)

</div>

---

## ✨ Características principales

| Área | Qué incluye |
| :--- | :--- |
| **🔐 Organizador con Google y salas privadas** | Crea sesiones de intercambio con título, descripción, fecha/hora, lugar o enlace, moneda, fondo personalizado y código único de 6 caracteres. |
| **🎟️ Invitados sin registro obligatorio** | Los participantes ingresan con el código de sala (`/?code=XXXXXX`), reclaman su perfil confirmando su correo o ingresando su **PIN de 4 dígitos**, o se registran manualmente mientras la sala está en preparación. |
| **🎲 Sorteo secreto con exclusiones** | Emparejamiento aleatorio sin auto-asignación ni ciclos mutuos de 2 personas, con soporte de exclusiones personalizadas (mutuas o unidireccionales) y vista previa re-emparejable antes de confirmar. |
| **✉️ Sobre lacrado interactivo** | Carta sellada 3D (`LogoCover` + `canvas-confetti`) que protege la confidencialidad hasta que el participante decide romper el sello y revelar a su amigo secreto. |
| **🎁 Listas de deseos y presupuesto inteligente** | Sugerencias con rango de precio, enlaces de compra, galería de imágenes, lista de **cosas a evitar** y cálculo automático o manual del presupuesto máximo. |
| **📅 Recordatorios y calendario** | Envío de notificaciones por correo (Resend o SMTP) para avisos de sorteo/recordatorios y exportación directa del evento a **Google Calendar** o archivo `.ics`. |
| **🌗 Diseño Atelier adaptable y SEO** | Modo claro/oscuro persistente, componentes accesibles sobre `bits-ui`, SSR para la página pública, `/robots.txt`, `/sitemap.xml`, Open Graph y datos estructurados JSON-LD (`WebApplication` y `FAQPage`). |

---

## 🧱 Stack tecnológico

- **Frontend y SSR:** Svelte 5 (Runes), SvelteKit, Tailwind CSS v4, `bits-ui`, `lucide-svelte`, `canvas-confetti`
- **Estado y caché:** `@tanstack/svelte-query` + stores reactivos en runes (`.svelte.ts`)
- **Backend / BaaS:** Firebase Auth (Google + sesiones anónimas para invitados) y Cloud Firestore con reglas en [`firestore.rules`](firestore.rules)
- **Correo transaccional:** Endpoints SvelteKit con soporte para **Resend API** o **Nodemailer (SMTP)**
- **Adaptador de despliegue:** `@sveltejs/adapter-vercel`

---

## 🗂️ Arquitectura

El proyecto sigue una separación por capas inspirada en **Clean Architecture**:

```text
src/
├── domain/                 # Entidades, value objects, repositorios (interfaces) y motor de sorteo
├── application/            # Puertos y casos de uso (sorteo, reclamo con PIN/correo, wishlists, avisos)
├── infrastructure/         # Contenedor DI, Firebase Auth, repositorios Firestore, email y uploads
├── lib/
│   ├── components/         # Componentes de UI (bits-ui, LogoCover, PinInput, diálogos, modales)
│   ├── layout/             # Header, Footer y SessionSidebar
│   ├── queries/            # Claves y hooks de TanStack Query
│   ├── seo/                # Configuración de metadatos, FAQ y JSON-LD
│   ├── server/             # Verificación de tokens Firebase y manejo seguro de imágenes
│   └── stores/             # Stores de autenticación, servicios y tema claro/oscuro
└── routes/
    ├── +page.svelte        # Entrada principal SSR + hidratación de sala / workspace
    ├── robots.txt/         # Generación dinámica de robots.txt
    ├── sitemap.xml/        # Generación dinámica de sitemap.xml
    └── api/
        ├── health/         # Estado del servidor
        ├── draw/notify/    # Envío de correos al confirmar el sorteo
        ├── reminders/dispatch/ # Despacho de recordatorios programados
        └── uploads/gift-image/ # Subida y lectura de imágenes de referencia
```

---

## 🚀 Instalación local

**Prerrequisitos:** Node.js `>= 20` y [`pnpm`](https://pnpm.io/).

1. **Clonar el repositorio:**

```bash
git clone https://github.com/KevinKeyssx/GiftMatch-Front.git
cd GiftMatch-Front
```

2. **Instalar dependencias:**

```bash
pnpm install
```

3. **Configurar variables de entorno:**

Crea un archivo `.env` en la raíz (puedes tomar como guía [`.env.example`](.env.example)) y completa tus credenciales de Firebase y correo.

4. **Iniciar servidor de desarrollo:**

```bash
pnpm run dev
```

La aplicación quedará disponible en `http://localhost:3000`.

---

## 🔑 Variables de entorno

| Variable | Ámbito | Descripción |
| :--- | :--- | :--- |
| `VITE_FIREBASE_API_KEY` | Cliente / SSR | API Key de tu proyecto Firebase |
| `VITE_FIREBASE_AUTH_DOMAIN` | Cliente / SSR | Dominio de autenticación Firebase |
| `VITE_FIREBASE_PROJECT_ID` | Cliente / SSR | ID del proyecto Firebase |
| `VITE_FIREBASE_STORAGE_BUCKET` | Cliente / SSR | Bucket de almacenamiento Firebase |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Cliente / SSR | Sender ID de Firebase |
| `VITE_FIREBASE_APP_ID` | Cliente / SSR | App ID de Firebase |
| `VITE_FIREBASE_MEASUREMENT_ID` | Cliente *(opcional)* | ID de Firebase Analytics |
| `PUBLIC_SITE_URL` | Servidor *(opcional)* | URL pública canónica para `canonical`, `sitemap.xml` y `robots.txt` |
| `APP_URL` | Servidor | URL pública base utilizada en enlaces de correos |
| `RESEND_API_KEY` | Servidor *(opcional)* | API Key de Resend para envío de correos |
| `EMAIL_FROM` | Servidor | Remitente de los correos salientes |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | Servidor *(opcional)* | Credenciales SMTP alternativas si no usas Resend |

---

## 🛠️ Scripts disponibles

```bash
pnpm run dev      # Servidor de desarrollo Vite en http://localhost:3000
pnpm run lint     # Sincroniza SvelteKit y ejecuta verificación de tipos con svelte-check
pnpm run build    # Genera el build de producción para Vercel (@sveltejs/adapter-vercel)
pnpm run preview  # Previsualiza localmente el build de producción
pnpm run clean    # Limpia carpetas generadas (.svelte-kit, dist, build)
```

---

## ☁️ Despliegue en Vercel

El proyecto ya incluye [`vercel.json`](vercel.json) y `@sveltejs/adapter-vercel`:

1. Importa el repositorio en **Vercel**.
2. Configura las variables de entorno en **Project Settings → Environment Variables**.
3. Publica las reglas de seguridad de [`firestore.rules`](firestore.rules) en **Firebase Console → Firestore Database → Rules**.
4. Cada push construirá automáticamente con `pnpm install --frozen-lockfile` y `pnpm run build`.

---

<div align="center">

Desarrollado con dedicación por [**KevinKeyssx**](https://kevinkeyssx-profile.vercel.app)

</div>
