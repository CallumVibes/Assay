# Tests

Run the app in real Chrome via Playwright, against mocked upstreams.

    cd .. && python3 -m http.server 8731 &
    for f in run run2 run3 run4 run5 run6 run7; do node $f.js || break; done

- `run.js`  — boot in both themes, every unit, a full six-holding session,
              the migration of old watched wallets into typed amounts,
              gold and silver by weight, the supply slice on the total card
              and a unit you name, privacy of every outbound request, and script injection.
- `run2.js` — backup encryption round trip, twenty corrupt or legacy states,
              offline and broken upstreams.
- `run3.js` — privacy after hardening, the content policy blocking
              exfiltration, a node setting left over from an older install
              being ignored, and seven hostile values proving nothing in
              storage can reach the policy at all.
- `run4.js` — proof that no font is ever loaded, including from an old
              install that had them switched on.
- `run5.js` — light as the default, auto following the phone, and a live
              contrast sweep of every rendered label in both themes.
- `run6.js` — the backup nudge appearing and staying quiet, notes rotating
              on every open, tap targets at 360px, the update prompt, the
              guide being reachable, and Settings staying grouped.
- `run7.js` — proof that holdings exist in exactly one storage key and
              nowhere else, and that erase actually erases.
- `checkhtml.py` — escape sequences left as literal text, tag balance, and
              any font size, letter-spacing, radius or inline margin that
              has wandered off the design scale.

256 assertions. Every one must pass before a push.
