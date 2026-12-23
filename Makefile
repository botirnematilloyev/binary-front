# www.binary.uz — serverdagi komandalar. Repo ildizidan ishga tushiriladi.
#
#   make deploy   — yangi kodni olib, yig'ib, ishga tushirish
#
# Admin bu yerda yo'q: u statik, `deploy/admin.Dockerfile` ga qarang.

COMPOSE := docker compose
SERVICE := www

.DEFAULT_GOAL := help
.PHONY: help deploy check pull up health status logs restart

help: ## Komandalar ro'yxati
	@grep -E '^[a-z]+:.*## ' $(MAKEFILE_LIST) | awk -F ':.*## ' '{printf "  make %-9s %s\n", $$1, $$2}'

# Qadamlar alohida `$(MAKE)` bilan: `make -j` da ham tartib buzilmaydi va
# birinchi xatoda to'xtaydi — build yiqilsa, eski konteyner ishlab turadi.
deploy: ## git pull + build + ishga tushirish + tekshirish
	@$(MAKE) --no-print-directory check
	@$(MAKE) --no-print-directory pull
	@$(MAKE) --no-print-directory up
	@$(MAKE) --no-print-directory health

check: ## Deploy'dan oldingi shartlar (.env, main branch)
	@test -f .env || { echo "XATO: .env yo'q. Avval: cp .env.production.example .env"; exit 1; }
	@branch=$$(git rev-parse --abbrev-ref HEAD); \
	test "$$branch" = main || { echo "XATO: hozir '$$branch' branch'i, main kerak: git switch main"; exit 1; }
	@$(COMPOSE) config --quiet

pull: ## main'dagi yangi kodni olish
	git pull --ff-only origin main

up: ## Image yig'ish va konteynerni almashtirish
	$(COMPOSE) up -d --build $(SERVICE)

# Port `.env` dagi WWW_PORT ga bog'liq, shuning uchun compose'dan so'raladi.
health: ## Sayt javob berayotganini tekshirish (~60 s kutadi)
	@addr=$$($(COMPOSE) port $(SERVICE) 3000) && test -n "$$addr" || { echo "XATO: konteyner ishlamayapti"; exit 1; }; \
	for i in $$(seq 1 30); do \
		if curl -fsS -m 5 -o /dev/null "http://$$addr/" 2>/dev/null; then \
			echo "OK: sayt javob beryapti ($$(git log -1 --format='%h %s'))"; exit 0; \
		fi; \
		sleep 2; \
	done; \
	echo "XATO: sayt javob bermadi. Oxirgi loglar:"; \
	$(COMPOSE) logs --tail=40 $(SERVICE); exit 1

status: ## Konteyner holati
	$(COMPOSE) ps $(SERVICE)

logs: ## Loglarni kuzatish (chiqish - Ctrl+C)
	$(COMPOSE) logs -f --tail=100 $(SERVICE)

restart: ## Qayta yig'masdan qayta ishga tushirish
	$(COMPOSE) restart $(SERVICE)
