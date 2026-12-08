# Tranzila payment confirmation

The existing Tranzila iframe and terminal handshake remain in use. The application
checks the terminal's transaction report before granting an invitation package.

1. Apply the transaction permissions migration. The server writes transaction
   records. Signed-in users retain read access to their own records.
2. In the terminal's **Additional Fields for Transaction**, register
   `meet_m_order_id` in an available slot. Set `TRANZILA_REPORT_ORDER_SLOT` to that
   slot number in Vercel. Verify that the legacy iframe sends the order ID into
   the corresponding `user_defined_<number>` report field.
3. Set `TRANZILA_REPORT_API_KEY` and `TRANZILA_REPORT_API_SECRET` in the server
   environment. These are the terminal's Reports API credentials. The terminal
   name and handshake password stay in their existing variables.
4. Confirm the credentials can read a transaction by index without charging a
   card. Verify in the test terminal that success, decline and late confirmation
   result in the expected package status. Keep card data and full provider
   responses out of logs.

Both browser callbacks and the Notify endpoint use the same verification. A
missing or unavailable report leaves the order pending. An approved order
reference, amount, currency and debit must match before quota is added. Payment
simulation remains available only through the existing test-mode path.

[Tranzila reports API](https://docs.tranzila.com/docs/reports/tranzila-transaction-reports-api/gettransactions)
· [Reports API authentication](https://docs.tranzila.com/docs/reports/authentication)
