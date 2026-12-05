# Tests

Run the app in real Chrome via Playwright, against mocked upstreams.

    cd .. && python3 -m http.server 8731 &
    node run.js && node run2.js && node run3.js

- `run.js`  — boot in both themes, every unit, a full five-holding session,
              privacy of every outbound request, and script injection.
- `run2.js` — backup encryption round trip, twenty corrupt or legacy states,
              offline and broken upstreams.
- `run3.js` — privacy after hardening, the content policy blocking
              exfiltration, a self-hosted node, and seven attempts to break
              out of the policy through the node URL.
- `checkhtml.py` — escape sequences left as literal text, and tag balance.

109 assertions. Every one must pass before a push.
