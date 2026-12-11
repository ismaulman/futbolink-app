# Pruebas automáticas de la app

Una máquina abre la app (versión web) y la usa sola: toca botones, escribe y revisa que todo aparezca bien.
Nunca toca el servidor real ni crea datos en FutboLink: el servidor está simulado.

## Qué prueba

1. **Todas las pantallas** (`crawl.py`): abre cada pestaña y cada pantalla con jugador, club y agencia (modo demo).
2. **Cuenta real con servidor vacío** (`live.py`): entra como jugador, staff y agencia con cuenta "real" sin datos.
   - Todas las pantallas tienen que abrir y mostrar su estado vacío sin romperse.
   - Nunca tienen que aparecer datos inventados del modo demo.
   - Si el servidor se cae, la app tiene que avisar.
3. **Recorridos de uso** (`journeys.py`): lo que hace una persona de verdad. Por ejemplo, ver una oferta, guardarla, postularse, escribir un mensaje, denunciar un perfil, publicar una búsqueda en 8 pasos, Recruit Match, cambiar el idioma y cerrar sesión.

Falla un paso si:
- la app tira un error,
- la pantalla queda en blanco,
- no aparece lo esperado,
- o se cuelan datos de demo en una cuenta real.

## Cómo se corre

```bash
bash e2e/test.sh            # todo (unos 5 minutos)
bash e2e/test.sh journeys   # solo los recorridos de uso
bash e2e/test.sh live       # solo la cuenta real
```

Necesita Python con Playwright (`pip install playwright && playwright install chromium`).

El informe queda en `e2e/out/informe.html`: primero las fallas, cada paso con su captura.

## Qué no prueba (hay que verlo en un teléfono)

- Micrófono, cámara, avisos push, Google y Apple, vibración y cómo se siente al usarla.
- El servidor real: para eso hacen falta cuentas de prueba.
