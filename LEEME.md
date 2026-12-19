# Churrikos · Ventas

App de ventas de la churrería Churrikos W&A: precios en $ y Bs con la tasa BCV automática, cobro mixto, un usuario por vendedor y resumen para la dueña. Funciona en el navegador del teléfono y se agrega a la pantalla de inicio.

- Datos: Supabase (proyecto `churrikos-ventas`). Las claves de cada persona NO están aquí.
- Tasa BCV: robot dentro de la base cada 20 min (ve.dolarapi.com) + respaldo desde los teléfonos + tasa manual de la dueña.
- Robot diario en `.github/workflows/latido.yml` para que la base gratis no se pause.
