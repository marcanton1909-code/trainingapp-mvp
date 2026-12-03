# TrainingApp

## Master 50+ en pruebas

El perfil inicial de Master 50+ usa la sesión actual de TrainingApp y un registro propio por atleta. La entrada pública para la futura página comercial es `/register/master50`. Quien ya tiene cuenta también puede usar `/onboarding/master50` o abrir su perfil desde **Mis datos**.

Para probar en desarrollo, aplica `api/migrations/2026-12-master50-profile.sql` a una copia de la base con el esquema actual y ejecuta el Worker de desarrollo. Inicia el frontend con la API de desarrollo y habilita la función en esa compilación.

```sh
VITE_MASTER50_ENABLED=1 VITE_API_URL=http://localhost:8787 npm --prefix app run dev
```

La entrada requiere que el alojamiento del frontend enrute ambos enlaces a la aplicación y conserve la ruta. El sitio comercial se puede conectar a `/register/master50` una vez que se valide ese flujo.

El registro desde Master 50+ crea la cuenta habitual sin activar ni consumir un cupo de la prueba de Performance. El registro general conserva la promoción actual.

Publica esta etapa en el siguiente orden.

1. Aplicar la migración aditiva a la base D1 de destino.
2. Publicar el Worker de TrainingApp con sus variables, secretos y enlaces existentes.
3. Publicar el frontend. Master 50+ se habilita por defecto en `app.trainingapp.run`. Usa `VITE_MASTER50_ENABLED=1` para probar en otro dominio o `0` para pausar el acceso en la compilación.
4. Verificar el registro con Google y correo, la reapertura del perfil y el guardado antes de enlazarlo desde el sitio comercial.

El alcance de esta etapa termina al guardar la edad por rango, la experiencia, el objetivo y la disponibilidad. La activación del programa y la generación de sesiones quedan pendientes del consentimiento, la validación de aptitud médica, la lógica de entrenamiento y el seguimiento del entrenador.

Para ejecutar las pruebas locales con dependencias instaladas y Node 24 o superior:

```sh
node tests/master50-smoke.cjs
node tests/onboarding-v2-smoke.cjs
```
