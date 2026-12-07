# NaijaMarket — AI-Powered Multi-Vendor Marketplace for Nigerian SMEs

TECH4YOUTH Full-Stack Web Development Capstone Project built with **React**, **React Router**, **Tailwind CSS**, **Axios**, **Node.js**, **Express.js**, **MySQL (`mysql2`)**, **JWT**, **bcrypt**, and **Multer**.

## Key Standout Features
- **Multi-Vendor Marketplace (`admin`, `vendor`, `customer` roles)**:
  - Customers browse all Nigerian SME stores, filter by vendor/category, search, sort, and paginate.
  - SME Vendors can register their own store (`store_name`, `store_description`), upload/manage their own products, and fulfill orders containing their items.
  - Admin supervises the entire marketplace, manages global categories, and monitors platform-wide revenue.
- **AI Shopping Assistant**: Floating natural-language assistant (`POST /api/assistant/recommend`) that parses Nigerian Naira budgets (e.g. `"laptop under ₦400,000 for programming"`), categories, and keywords against live MySQL inventory.
- **Smart Product Recommendations**:
  - **Customers who bought this also bought** (SQL order co-occurrence + category fallback on product details).
  - **Recommended For You** (personalized from user cart/order history on the Home Page).
- **Location-Based Nigerian Delivery**: Automatic delivery fee and estimated delivery date calculation at checkout for **Lagos**, **Enugu**, **Abuja**, **Port Harcourt**, **Ibadan**, and **Kano**.
- **Visual Real-Time Order Tracking**: 5-stage progress stepper (`Order Placed` -> `Confirmed` -> `Processing` -> `Out for Delivery` -> `Delivered`).
- **Business Analytics & Inventory Prediction**: Daily revenue bar chart, top customers, best-selling products, and automated stock-runout day warnings based on 14-day sales velocity.
- **Progressive Web App (PWA)**: Installable web app manifest ([manifest.webmanifest](file:///C:/Users/Dell%20Latitude/OneDrive/Desktop/capstone/Frontend/capstone/public/manifest.webmanifest)) and offline app-shell caching service worker ([sw.js](file:///C:/Users/Dell%20Latitude/OneDrive/Desktop/capstone/Frontend/capstone/public/sw.js)).

## Setup & Running Locally

### 1. Configure & Initialize Backend
1. Start MySQL locally (MySQL Workbench, XAMPP, or MySQL Server).
2. Copy `Backend/.env.example` to `Backend/.env` and set your MySQL credentials and `JWT_SECRET`.
3. Install packages, initialize/seed the database, and start the server:
   ```powershell
   cd Backend
   npm install
   npm run db:init
   npm run dev
   ```
   *(If you already ran `db:init` earlier on an older schema, drop `mini_ecommerce` first or re-run `schema.sql` cleanly so new vendor/delivery columns are created.)*

### 2. Run Frontend
```powershell
cd Frontend\capstone
npm install
npm run dev
```
Open `http://localhost:5173`.

## Demo Credentials (created by `npm run db:init`)
- **Admin**: `admin@tech4youth.com` / `Admin123!`
- **Vendor 1 (Zuri Tech Hub)**: `vendor1@tech4youth.com` / `Vendor123!`
- **Vendor 2 (Lagos Style & Craft)**: `vendor2@tech4youth.com` / `Vendor123!`
- **Customer**: `customer@tech4youth.com` / `Customer123!`

## API Endpoints
- **Auth & Vendors**: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/profile`, `GET /api/auth/vendors`
- **Categories**: `GET /api/categories`, `POST /api/categories`
- **Products & Recommendations**: `GET /api/products`, `GET /api/products/recommended`, `GET /api/products/:id`, `GET /api/products/:id/recommendations`, `POST /api/products`, `PUT /api/products/:id`, `DELETE /api/products/:id`
- **AI Shopping Assistant**: `POST /api/assistant/recommend`
- **Cart**: `GET /api/cart`, `POST /api/cart/add`, `PUT /api/cart/update/:id`, `DELETE /api/cart/remove/:id`
- **Orders, Delivery & Analytics**: `GET /api/orders/delivery-zones`, `POST /api/orders`, `GET /api/orders`, `GET /api/orders/:id`, `PUT /api/orders/status/:id`, `GET /api/orders/admin/summary`
