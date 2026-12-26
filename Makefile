.PHONY: check

RUFF = uvx ruff@0.17.3
STAMP_CHECK = uvx --from git+https://github.com/chocs-cat/stamp-spec@v0.3.0 stamp-check
PYTHON = uv run --no-project --python 3.12 --with fonttools==4.68.0 python

# Everything CI checks. Run it before every push.
check:
	python3 tools/check.py
	$(STAMP_CHECK)
	$(RUFF) check .
	$(RUFF) format --check .
	$(PYTHON) -m unittest discover -s tests
	@if command -v claude >/dev/null 2>&1; then \
		claude plugin validate . && claude plugin validate plugins/repokit && \
		claude plugin validate plugins/repokit-band && claude plugin test plugins/repokit-band; \
	else \
		echo "skipped: claude plugin validate and test (claude is not on PATH)"; \
	fi
