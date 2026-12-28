# Offline shadow pilot

Run as the unprivileged Civitas account on Ubuntu x86-64 with a user systemd session, cgroup v2, Landlock ABI >= 3 and libseccomp. No daemon or automatic publishing. The runner needs read-only Civitas SQL views and the existing hash-checked anchors/text spool.

Private directory ~/civitas-private/qwen (0700), outside the repository:

* model.gguf (0400): Qwen/Qwen3-8B-GGUF revision 7c41481f57cb95916b40956ab2f0b139b296d974, Qwen3-8B-Q4_K_M.gguf SHA256 d98cdcbd03e17ce47681435b5150e34c1417f50b5c0019dd560e4882c5745785
* runtime/: ggml-org/llama.cpp llama-b13735-bin-ubuntu-x64.tar.gz stripped one directory, SHA256 225f8bc8050b5a897390e2d686dff5c61603c1f830351d2c2563855ad09f9dd5
* shadow.sqlite: private flags and timings, no publish permission. Only use public chain texts as prompts are visible in local process arguments.

Run python3 -I local/qwen_isolate.py --test, then python3 -I local/qwen_pilot.py --check and inspect expected versus actual classifications. A successful process exit does not imply classification accuracy. The initial test missed a prompt injection that the rule detected. Do not rely on an unflagged result. Keep attachments blocked.

Run python3 -I local/qwen_pilot.py 12 for a bounded batch of up to twelve new documents. Use python3 -I local/qwen_report.py for the summary. Inputs over 3200 UTF-8 bytes are deferred. The model runs with a 120s limit per item, a quota equivalent to four CPUs and 8 GiB cgroup memory. Results are shadow-only. This is a process sandbox, not a VM. Benchmark across languages and epoch transitions before considering ongoing operation.

## Scheduled advisory analysis and regression test

The authorized user crontab runs local/qwen_cycle.sh at minutes 07,22,37,52. It requires the user systemd bus. The cycle skips if the bus is unavailable, the battle2/phase marker is not done, three nodes are not running, disk headroom is low or the private qwen/paused file exists. There is no guarantee of operation after logout without a user manager. The job starts up to eight documents, stores decisions in shadow.sqlite and never publishes, hides or releases content. Analysis is separate from application security. Do not lift the attachment block based on scores.

The production runner is qwen_pilot_v2.py using qwen_isolate_v2.py and qwen_policy_v3.py. The two test passes used the original pilot and then the second prompt with qwen_policy.py. Run python3 -I local/qwen_replay.py to verify the text pairs and evaluate current rules against the frozen second-pass outputs in the private test-evidence-640.tar.gz. This is regression testing after seeing the answers. It is not independent validation. No real malware or end-user browser exploits were tested. The archived results are only synthetic inputs and measured metrics. The benchmark scripts use fixed paths and are intended for a clean test directory, not for concurrent use with the scheduled worker.
