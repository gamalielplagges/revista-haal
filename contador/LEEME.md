# Contador de lecturas

`Codigo.gs` va en un proyecto de Google Apps Script de la cuenta que administra la revista.

1. En https://script.new pega el contenido de `Codigo.gs` y guarda.
2. Elige la función `instalar`, toca Ejecutar y autoriza. Se crea la planilla privada "Lecturas Revista HAAL"; la clave está en su hoja "Clave".
3. Implementar > Nueva implementación > Aplicación web. Ejecutar como: Yo. Acceso: Cualquier usuario.
4. Copia la dirección que termina en `/exec` a `config.js`.

Las lecturas se ven en la app, agregando `#lecturas` a su dirección. La clave no va en este repositorio.

Una apertura es cada vez que alguien abre un número para hojearlo o leerlo. El último número, que ya aparece en la portada de la app, suma cuando se pasa la primera página.

Una lectura es un texto abierto al menos 10 segundos, contada una vez al día por equipo. Leer un artículo también suma una lectura a su número. Sin conexión no se cuenta.
