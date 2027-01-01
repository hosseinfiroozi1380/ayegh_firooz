// ابتدا داده‌های پایه را می‌خوانیم و سپس ابزار طراحی را اجرا می‌کنیم.
import { loadDesignerCatalog } from '../catalog-loader.js';
await loadDesignerCatalog();
await import('./app.js');
await import('./lib/3d.js');
