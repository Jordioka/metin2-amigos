# Metin2 Amigos

Web y launcher de un servidor privado para jugar entre amigos.

- `index.html`: web con estado del servidor, registro de cuentas y descarga del launcher.
- `config.json`: dirección actual del servicio (registro, estado y descargas). La actualiza `tools/tunel.ps1`.
- `launcher/Launcher.cs`: código del launcher (descarga y actualiza el cliente, comprueba el servidor y abre el juego).

El launcher compilado se publica en *Releases*. Los archivos del juego no están en este repositorio: el launcher los descarga del servidor.
