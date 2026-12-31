# コロコロ天空コース

スマホを傾けてボールをゴールまで転がす3Dゲームです。
登録やログインはなく、パスワードやカード番号などの入力を求めることもありません。

遊ぶ: https://fumikirikankan.github.io/korokoro/

- `docs/` 公開されるファイル（`build.py` が自動で作るので直接編集しない）
- `src/game/` ゲーム本体（`levels.js` がコースの設計図）
- `src/app/` ホーム画面への追加、オフライン、自動更新
- `tests/view_test.py` 視点の確認と画面写真
- `tests/map_check.py` コースの形の検査、`tests/fork_test.py` 分かれ道の確認
- `tests/app_test.py` オフラインと更新、`tests/sound_test.py` 音、`tests/play_test.py` 全ステージの自動プレイ

更新の手順: `src/` を直す → `python3 build.py` → `python3 tests/app_test.py` → コミットして push

three.js（MIT）、Mochiy Pop One と M PLUS Rounded 1c（SIL OFL）を使用しています。ライセンス文は `src/vendor/` にあります。
