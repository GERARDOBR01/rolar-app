# Seguridad

Si encuentras una falla que deje ver, cambiar o borrar datos de otra persona, o gastar recursos ajenos, **no abras un issue**:
escribe a [palestra.dev@gmail.com](mailto:palestra.dev@gmail.com) con «Seguridad» en el asunto, qué pasa y cómo repetirlo.

Por favor prueba solo con cuentas tuyas y no saques datos de nadie más. Rolar lo hace una persona: no hay pago por fallas, pero sí
respuesta y crédito, si lo quieres.

**In English:** please report vulnerabilities by email (subject "Security"), not in public issues. Test only with your own accounts.

Cómo se cuidan los datos: [arquitectura](../docs/ARCHITECTURE.md) y [privacidad](https://gerardobr01.github.io/rolar/legal/).
Las llaves `sb_publishable_…` que se ven en el código son públicas por diseño: van dentro de la app, y lo que protege los datos es RLS.
