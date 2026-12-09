# Tranzila legacy checkout

The existing terminal, handshake and iframe are used with
`TRANZILA_TERMINAL_NAME` and the existing terminal password setting. Reports API
keys and a terminal order-reference slot are unnecessary for this checkout.

The application uses the legacy callback result, with an explicit response
code, amount, currency and transaction index. Package activation stays
server-side and commits with the transaction journal. Invitation sending and
additional packs use the package and quota saved on the event.

The legacy callback has no independently verified provider authentication.
End-to-end acceptance requires a controlled terminal payment and confirmation
that the selected package or additional credits are applied exactly once.
