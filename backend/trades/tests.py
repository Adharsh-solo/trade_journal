from decimal import Decimal

from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Trade

TEST_PASSWORD = "test-secret-password"
AUTH_HEADERS = {"HTTP_X_APP_PASSWORD": TEST_PASSWORD}


@override_settings(APP_PASSWORD=TEST_PASSWORD, SECURE_SSL_REDIRECT=False)
class TradeAPITests(APITestCase):
    url = "/api/trades/"

    def detail_url(self, trade_id: int) -> str:
        return f"/api/trades/{trade_id}/"

    def setUp(self):
        self.sample_payload = {
            "date": "2026-12-15",
            "stock": "AAPL",
            "entry_price": "185.50",
            "exit_price": "192.25",
            # Deliberately unrelated to (exit - entry) to prove it is stored verbatim.
            "profit_loss": "42.75",
        }

    # --- Password protection tests ---

    @override_settings(APP_PASSWORD="")
    def test_refuses_all_requests_when_app_password_not_set(self):
        trade = Trade.objects.create(
            date="2026-12-01",
            stock="MSFT",
            entry_price=Decimal("400.00"),
            exit_price=Decimal("405.00"),
            profit_loss=Decimal("50.00"),
        )
        responses = [
            self.client.get(self.url),
            self.client.post(self.url, self.sample_payload, format="json"),
            self.client.get(self.detail_url(trade.id)),
            self.client.put(self.detail_url(trade.id), self.sample_payload, format="json"),
            self.client.patch(self.detail_url(trade.id), {"stock": "GOOG"}, format="json"),
            self.client.delete(self.detail_url(trade.id)),
        ]
        for response in responses:
            self.assertEqual(response.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)

    @override_settings(APP_PASSWORD="   ")
    def test_refuses_requests_when_app_password_is_whitespace(self):
        response = self.client.get(self.url, HTTP_X_APP_PASSWORD="   ")
        self.assertEqual(response.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)

    def test_rejects_missing_password_header(self):
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_rejects_wrong_password_header(self):
        response = self.client.get(self.url, HTTP_X_APP_PASSWORD="wrong-password")
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_accepts_correct_password_header(self):
        response = self.client.get(self.url, **AUTH_HEADERS)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data, [])

    @override_settings(SECURE_SSL_REDIRECT=True)
    def test_redirects_http_to_https_when_ssl_redirect_enabled(self):
        response = self.client.get(self.url, secure=False, **AUTH_HEADERS)
        self.assertEqual(response.status_code, status.HTTP_301_MOVED_PERMANENTLY)
        self.assertTrue(response["Location"].startswith("https://"))

    # --- Create tests ---

    def test_create_trade_preserves_manual_profit_loss(self):
        response = self.client.post(
            self.url, self.sample_payload, format="json", **AUTH_HEADERS
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["date"], "2026-12-15")
        self.assertEqual(response.data["stock"], "AAPL")
        self.assertEqual(response.data["entry_price"], "185.50")
        self.assertEqual(response.data["exit_price"], "192.25")
        self.assertEqual(response.data["profit_loss"], "42.75")

        trade = Trade.objects.get(pk=response.data["id"])
        self.assertEqual(trade.profit_loss, Decimal("42.75"))

    def test_create_trade_allows_negative_profit_loss_even_if_exit_exceeds_entry(self):
        payload = {
            "date": "2026-12-16",
            "stock": "TSLA",
            "entry_price": "200.00",
            "exit_price": "210.00",
            "profit_loss": "-125.40",
        }
        response = self.client.post(self.url, payload, format="json", **AUTH_HEADERS)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["profit_loss"], "-125.40")

    def test_create_trade_rejects_blank_stock_and_negative_prices(self):
        bad_stock = {**self.sample_payload, "stock": "   "}
        res_stock = self.client.post(self.url, bad_stock, format="json", **AUTH_HEADERS)
        self.assertEqual(res_stock.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("stock", res_stock.data)

        bad_price = {**self.sample_payload, "entry_price": "-1.00"}
        res_price = self.client.post(self.url, bad_price, format="json", **AUTH_HEADERS)
        self.assertEqual(res_price.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("entry_price", res_price.data)

    def test_create_trade_requires_all_five_fields(self):
        response = self.client.post(
            self.url, {"stock": "NVDA"}, format="json", **AUTH_HEADERS
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        for field in ("date", "entry_price", "exit_price", "profit_loss"):
            self.assertIn(field, response.data)

    # --- Ordering & month filter tests ---

    def test_list_orders_newest_first_and_filters_by_month(self):
        t_nov = Trade.objects.create(
            date="2026-11-28",
            stock="INFY",
            entry_price=Decimal("1500.00"),
            exit_price=Decimal("1520.00"),
            profit_loss=Decimal("200.00"),
        )
        t_dec_1 = Trade.objects.create(
            date="2026-12-10",
            stock="TCS",
            entry_price=Decimal("3900.00"),
            exit_price=Decimal("3850.00"),
            profit_loss=Decimal("-500.00"),
        )
        t_dec_2 = Trade.objects.create(
            date="2026-12-10",
            stock="HDFC",
            entry_price=Decimal("1700.00"),
            exit_price=Decimal("1710.00"),
            profit_loss=Decimal("100.00"),
        )

        res_all = self.client.get(self.url, **AUTH_HEADERS)
        self.assertEqual(res_all.status_code, status.HTTP_200_OK)
        self.assertEqual(
            [row["id"] for row in res_all.data],
            [t_dec_2.id, t_dec_1.id, t_nov.id],
        )

        res_dec = self.client.get(f"{self.url}?month=2026-12", **AUTH_HEADERS)
        self.assertEqual(res_dec.status_code, status.HTTP_200_OK)
        self.assertEqual([row["id"] for row in res_dec.data], [t_dec_2.id, t_dec_1.id])

        res_bad = self.client.get(f"{self.url}?month=2026-13", **AUTH_HEADERS)
        self.assertEqual(res_bad.status_code, status.HTTP_400_BAD_REQUEST)

    # --- Update tests ---

    def test_update_trade_put_and_patch(self):
        trade = Trade.objects.create(
            date="2026-12-05",
            stock="AAPL",
            entry_price=Decimal("180.00"),
            exit_price=Decimal("190.00"),
            profit_loss=Decimal("100.00"),
        )

        put_payload = {
            "date": "2026-12-06",
            "stock": "AMD",
            "entry_price": "140.00",
            "exit_price": "145.00",
            "profit_loss": "-18.50",
        }
        put_res = self.client.put(
            self.detail_url(trade.id), put_payload, format="json", **AUTH_HEADERS
        )
        self.assertEqual(put_res.status_code, status.HTTP_200_OK)
        self.assertEqual(put_res.data["stock"], "AMD")
        self.assertEqual(put_res.data["profit_loss"], "-18.50")

        patch_res = self.client.patch(
            self.detail_url(trade.id),
            {"profit_loss": "250.00"},
            format="json",
            **AUTH_HEADERS,
        )
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_res.data["stock"], "AMD")
        self.assertEqual(patch_res.data["profit_loss"], "250.00")

        trade.refresh_from_db()
        self.assertEqual(trade.profit_loss, Decimal("250.00"))

    def test_update_nonexistent_trade_returns_404(self):
        response = self.client.patch(
            self.detail_url(99999), {"stock": "IBM"}, format="json", **AUTH_HEADERS
        )
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    # --- Delete tests ---

    def test_delete_trade(self):
        trade = Trade.objects.create(
            date="2026-12-08",
            stock="AMZN",
            entry_price=Decimal("210.00"),
            exit_price=Decimal("215.00"),
            profit_loss=Decimal("75.00"),
        )
        del_res = self.client.delete(self.detail_url(trade.id), **AUTH_HEADERS)
        self.assertEqual(del_res.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Trade.objects.filter(pk=trade.id).exists())

        get_res = self.client.get(self.detail_url(trade.id), **AUTH_HEADERS)
        self.assertEqual(get_res.status_code, status.HTTP_404_NOT_FOUND)

    # --- Close / Reopen journal tests ---

    def test_close_and_reopen_journal_months(self):
        t_jan = Trade.objects.create(
            date="2026-01-10",
            stock="AAPL",
            entry_price=Decimal("180.00"),
            exit_price=Decimal("190.00"),
            profit_loss=Decimal("100.00"),
        )
        t_feb = Trade.objects.create(
            date="2026-02-12",
            stock="MSFT",
            entry_price=Decimal("400.00"),
            exit_price=Decimal("395.00"),
            profit_loss=Decimal("-50.00"),
        )

        # Requires password header on close/reopen too.
        unauth_close = self.client.post(f"{self.url}close/", format="json")
        self.assertEqual(unauth_close.status_code, status.HTTP_401_UNAUTHORIZED)
        unauth_reopen = self.client.post(
            f"{self.url}reopen/", {"month": "2026-01"}, format="json"
        )
        self.assertEqual(unauth_reopen.status_code, status.HTTP_401_UNAUTHORIZED)

        # Close only January.
        res_close_jan = self.client.post(
            f"{self.url}close/", {"month": "2026-01"}, format="json", **AUTH_HEADERS
        )
        self.assertEqual(res_close_jan.status_code, status.HTTP_200_OK)
        self.assertEqual(res_close_jan.data["closed_count"], 1)
        self.assertEqual(res_close_jan.data["months"], ["2026-01"])

        res_open = self.client.get(f"{self.url}?closed=false", **AUTH_HEADERS)
        self.assertEqual([row["id"] for row in res_open.data], [t_feb.id])

        res_closed = self.client.get(f"{self.url}?closed=true", **AUTH_HEADERS)
        self.assertEqual([row["id"] for row in res_closed.data], [t_jan.id])

        # Close remaining open trades (February).
        res_close_all = self.client.post(
            f"{self.url}close/", {}, format="json", **AUTH_HEADERS
        )
        self.assertEqual(res_close_all.status_code, status.HTTP_200_OK)
        self.assertEqual(res_close_all.data["closed_count"], 1)
        self.assertEqual(res_close_all.data["months"], ["2026-02"])

        # Reopen January back into active journal.
        res_reopen = self.client.post(
            f"{self.url}reopen/", {"month": "2026-01"}, format="json", **AUTH_HEADERS
        )
        self.assertEqual(res_reopen.status_code, status.HTTP_200_OK)
        self.assertEqual(res_reopen.data["reopened_count"], 1)

        t_jan.refresh_from_db()
        t_feb.refresh_from_db()
        self.assertFalse(t_jan.is_closed)
        self.assertTrue(t_feb.is_closed)

        # Invalid month/closed query values return 400.
        self.assertEqual(
            self.client.get(f"{self.url}?closed=maybe", **AUTH_HEADERS).status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(
            self.client.post(
                f"{self.url}reopen/", {}, format="json", **AUTH_HEADERS
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_create_no_trade_row_allows_blank_money_fields(self):
        response = self.client.post(
            self.url,
            {"date": "2026-12-29", "stock": "no trade"},
            format="json",
            **AUTH_HEADERS,
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["stock"], "No Trade")
        self.assertIsNone(response.data["entry_price"])
        self.assertIsNone(response.data["exit_price"])
        self.assertIsNone(response.data["profit_loss"])

        # Real trades still require all three money fields.
        bad_res = self.client.post(
            self.url,
            {"date": "2026-12-29", "stock": "NVDA", "entry_price": None},
            format="json",
            **AUTH_HEADERS,
        )
        self.assertEqual(bad_res.status_code, status.HTTP_400_BAD_REQUEST)
        for field in ("entry_price", "exit_price", "profit_loss"):
            self.assertIn(field, bad_res.data)

    def test_ping_endpoint_returns_ok_without_password(self):
        get_res = self.client.get("/ping/")
        self.assertEqual(get_res.status_code, status.HTTP_200_OK)
        self.assertEqual(get_res.json(), {"status": "ok"})

        head_res = self.client.head("/ping/")
        self.assertEqual(head_res.status_code, status.HTTP_200_OK)

