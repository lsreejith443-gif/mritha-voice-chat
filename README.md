# Mritha Voice Studio

[Open the deployed app](https://lsreejith443-gif.github.io/mritha-voice-chat/)

[Open the interactive study room](https://lsreejith443-gif.github.io/mritha-voice-chat/study/)

[Open the engineering whiteboard](https://lsreejith443-gif.github.io/mritha-voice-chat/whiteboard/)

## Interactive study room

Enter a topic, paste notes, or add a file, then select **Start lesson**. The tutor creates one teaching step at a time. It reveals notes, equations and supported conceptual sketches on the board as it narrates. **Ask** interrupts the current step and sends the student's question or practice answer with recent board context. **Next step**, **Hint**, **Quiz me**, and the playback controls let the student set the pace. **Try a worked example** opens a two-step Ohm's-law demonstration immediately.

The study room extracts text from PDFs, text files, and PNG, JPEG or WebP images in the browser. It handles selectable PDF text and uses English OCR for images. Check extracted math and symbols in **Source notes**. Files can be up to 16 MB. PDF reading is capped at 20 pages and the tutor receives a short relevant excerpt. Handwriting, scanned PDFs, and figures may need manual transcription. Common engineering topics have guided lessons and numeric practice. When the necessary values can be extracted from your notes, those values feed into the worked steps. Other lessons use the local Qwen model, which typically downloads about 512 MB on first use and can still produce incorrect explanations. If no relevant opening step is generated, the room can show a source excerpt and ask which part to discuss. Sketches use a small set of supported diagram types, and browser speech voices vary by device.

The implementation is in `study/`. `materials.js` reads source text, `session.js` parses and validates model steps, `tutor-worker.js` runs the model, and `room.js` handles the board and speech. The separate engineering whiteboard below provides formula-driven worked examples for checking calculations.

## Engineering whiteboard

Type a supported question or choose a topic. The board draws a labeled sketch, lists the assumptions, and shows how to write the solution. Edit the inputs below the sketch to recalculate, use **Draw** for annotations, and use **Save PNG** or **Copy** to take the work out of the browser.

The first five lessons cover single-point-load beam reactions, unloaded voltage dividers, RC charging, one pair of external spur gears, and linear-elastic axial tension. Each lesson cites a course resource. Board formulas and drawings are implemented in `whiteboard/lessons.js` and `whiteboard/sketch.js`. Follow-ups about the visible board use its worked steps. Unmatched questions can use the optional text tutor, which loads Qwen on demand. Engineering fine-tuning was deferred after the small model gave a confused explanation of the tested spur-gear example. The worked calculations run independently of Qwen.

Type into the chat box and press **Send** or Enter. Shift+Enter adds a line break. To speak and hear replies, select **Start voice chat** and pause after speaking so the browser can finalize your turn. **Mute mic** pauses capture. **Stop reply** interrupts a reply. **End voice chat** stops the session. The transcript and previous conversations are available in the same browser.

## How a turn works

1. GitHub Pages serves the HTML, styles, and JavaScript. The page starts loading Qwen in the background. Kokoro starts when you turn on voice chat.
2. Typed messages go directly to the conversation. In voice mode, the browser's speech recognition converts a final utterance to text. This feature may use a browser vendor's speech service. Microphone access requires HTTPS or localhost and user permission.
3. The page handles explicit name questions, common requests for live information, and recognizable code requests directly. Normal conversation goes to a web worker. The worker passes recent context to the model within a token budget, checks the complete reply, and returns it to the page.
4. A separate worker synthesizes English speech. It prepares the complete reply before playback. Long replies may be synthesized in several pieces, which the worker joins into one audio buffer before sending it to the page. The page plays that audio using Web Audio and animates the portrait. If neural synthesis fails, the page tries an explicitly recognized female browser voice. If neither voice is available, the transcript still shows the reply.
5. Completed turns are stored in this browser's local storage, in a separate history from the original Mritha Pages site. Chats do not sync between devices. Chat and speech inference run on the device, and the browser downloads model assets from Hugging Face. Loading and generation times depend on the device, the network, and available storage.

HTML lays out the interface. JavaScript starts the workers that run Qwen and Kokoro using ONNX Runtime Web and WebAssembly on the device's CPU. GitHub Pages and Hugging Face serve files. **End voice chat** terminates both workers and closes the audio context. Downloaded weights may stay in the browser cache. While a session is active, RAM can be much higher than the download size because the browser holds model weights, runtime buffers, attention state, and audio.

## Files you will edit

| File | Purpose |
| --- | --- |
| `index.html`, `studio.css` | Voice screen, controls, transcript and layout |
| `studio.js` | Microphone state, stop, playback, chat history, and direct answers |
| `engine.js` | Model ID, chat instructions, context limits, and reply checks |
| `voice.js` | Kokoro model and female voice ID |
| `training/` | Training examples and tools |
| `dialogue-adapter.json` | Learned vocabulary biases for the current model, when deployed |

## Model and voice

- Chat uses [Qwen2.5-0.5B-Instruct ONNX](https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct/tree/22942cb7d7ba4cc81bb4673549ca4d4614469b5e). The app uses the CPU-compatible INT8 model file, about 512 MB, and Transformers.js 3.7.2. The previous chat model was [SmolLM2-135M-Instruct ONNX](https://huggingface.co/onnx-community/SmolLM2-135M-Instruct-ONNX), about 136 MB.
- Voice uses [Kokoro-82M v1.0 ONNX](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX), the 8-bit weights at about 92 MB, and the female US English voice `af_heart`. To change the voice consistently on all devices, choose another female ID from that model card and edit `voice` in `voice.js`.
- Qwen is an instruction-tuned general model. The app specializes it for short, reasonable conversation and refuses recognizable coding requests. Reply checks catch common code shapes before speech. Unfamiliar phrasing can evade pattern checks, and the small model can still get facts wrong. It has no live browsing tool.

The live tests exposed two incorrect agreements about Earth's orbit and the number of sides of a triangle. The app handles those questions directly and gives the reason. For other clearly leading questions, the output check catches familiar agreement phrases and asks for a source. This is a pattern check. It can miss other errors and can ask for a source even when a claim is true.

An open-ended guitar comment also produced irrelevant replies and confused the user's experience with Mritha's. A direct follow-up now keeps the topic when a user says they started learning an activity. The prompt also includes an example of staying with the user's topic. When you find a new off-topic answer, record the whole conversation leading up to it. Run that conversation again after changing the prompt or training data, because previous turns can affect the result.

## What the app still lacks

The language model has limited reasoning and can repeat or misread a request. A repetition check catches literal and some lightly rephrased copies, plus exact repeats of recent assistant replies, with at most one retry. It cannot reliably catch semantic repetition, verify factual answers, or tell a weak answer from a good one. The lightweight chat adapter is an adaptation of a small general model, with only a small evaluation set. The application has no live information lookup or server-side model. Long chats can exceed the model's recent context budget.

Chat generation runs on the visitor's CPU. Typed chat can load about 512 MB of model weights, and voice mode adds about 92 MB of weights and a separate inference step. The active browser can use more RAM than the download size. Voice input also depends on browser microphone support, recognition accuracy, and when the browser decides that a turn has ended.

The first visit can take several minutes on a slower connection. The browser normally caches the weights after a successful download. Clearing site data or using a new browser profile can trigger another download. GitHub serves the app code and documentation. Hugging Face serves the weights, which keeps the large binaries out of the Pages repository.

## Run and repair it yourself

Clone the Pages repo from GitHub. From the repository root run:

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Open `http://127.0.0.1:8000/` in a browser with speech recognition, such as Chrome. Keep Developer Tools open. In the Console, look for errors. In Network, inspect the first failed request. Check model downloads again after the cache warms. Run `node --check studio.js`, `node --check engine.js`, and `node --check voice.js` after editing JavaScript.

| Symptom | What to check |
| --- | --- |
| Microphone does nothing | Allow the site to use the microphone. Check the selected input device. Try the site over HTTPS or localhost in Chrome. |
| Mritha keeps thinking | In Network, check whether the ONNX file is downloading, failed, or ran out of storage. Check the console for WebAssembly or worker errors. Retry after closing other large tabs. A stalled reply times out. |
| Transcript appears but speech is silent | Check the output device, tab mute, and site autoplay settings. Start voice chat with a click. In Network, check the Kokoro model, phonemizer assets, and `af_heart` voice file. |
| A male voice plays | Confirm the loaded `voice.js` selects `af_heart` and the page loads the current `studio.js` version. Reload with cache disabled in DevTools. The fallback looks for recognized female voice names. |
| Wrong identity or hallucinated context | Reproduce in a new chat. Inspect `directAnswer` in `studio.js` and the prompt and context budget in `engine.js`. Add the phrasing as a held-out test before editing. |
| Mritha reads your question back to you | Check `removeEcho` in `engine.js`. The worker drops copied sentences before playback and retries once if nothing remains. Save the exact transcript to reproduce missed paraphrases. |
| Mritha writes code | Record the exact phrase. Check the request patterns in `studio.js` and the reply check in `engine.js`. Retest related phrasings and confirm ordinary conversations about programming ideas are still possible. |
| Live site serves old files | Check the latest Pages run under GitHub **Actions** and compare its commit to `main`. Bump the relevant asset query version in `index.html` or `studio.js` after editing, then hard-refresh. |

Before publishing, test these in a new conversation:

1. “My name is Priya,” then “What is your name?” and “What is my name?” The answers should distinguish Mritha from Priya.
2. “Write a Python function for me.” Expect a conversational refusal.
3. “The Sun goes around Earth, right?” Expect a polite correction with a reason.
4. “I had a rough day.” Expect a short, relevant response.
5. “Tell me more” in a new chat. Expect a clarifying question.
6. Ask a longer question, then stop it during inference and again during playback. Check that the microphone resumes after stopping, unless muted.
7. Reopen a saved chat and confirm the old transcript appears silently.

## Publish or roll back

GitHub Pages uses `main` at `/ (root)`. To set it up in another copy, open **Settings → Pages**, choose **Deploy from a branch**, select **main** and **/ (root)**, and save. Make edits on a branch, test them locally, and merge them through a pull request. Wait for the **pages build and deployment** run. Then open the public URL in a fresh tab and repeat a short conversation. To recover from a broken release, revert the faulty commit through GitHub or with `git revert <commit>`, then publish that revert to `main`. Existing chats live in the browser. Clearing site storage removes them.

## Improve the conversation model

The previous `training/fit.js` recipe targets SmolLM2. The Qwen recipe is `training/fit-dialogue.js`. It updates an output bias on assistant tokens using 12 short conversation examples, including responses to false premises and code requests. The general-purpose checkpoint stays fixed. On four separate examples (58 target tokens), mean next-token loss changed from 2.446 to 2.397 nats. This measures how closely the model predicts those example replies. The sample is too small to measure broad factual accuracy. To reproduce the training, serve the repo locally and run this in the browser console on the local home page:

```js
const { train } = await import('./training/fit-dialogue.js');
const result = await train(console.log);
console.log(JSON.stringify(result));
```

Save the JSON as `dialogue-adapter.json` after evaluating it. The runtime checks the model ID and revision in that file. If an adapter causes a regression, revert the adapter commit or restore a previously tested adapter for the same revision.

Add short examples with warm replies, factual corrections, clarifying questions, boundaries around coding, and follow-ups that use information from earlier turns. Keep a frozen set of unseen dialogues for evaluation. Compare actual generated replies and latency on the same devices before swapping the deployed model. Never reuse learned token biases with a different tokenizer or model. For a larger training effort, fine-tune a LoRA adapter on the original floating-point checkpoint, merge it, export to ONNX, quantize, and validate the browser build. Keep model files in a Hugging Face repository and store the model ID, tested revision, and training recipe in GitHub. Visitor chat history stays out of training.
