# Mritha Voice Chat

[Open Mritha](https://lsreejith443-gif.github.io/mritha-voice-chat/)

Mritha is an AI voice assistant created by Sreejith L. Confirm that you are at least 18, then select **Start voice chat** and speak. **Mute mic** pauses capture, **Stop reply** stops the current response, and **End voice chat** releases the model workers and audio context. The page shows a transcript and a list of saved conversations.

## Voice and conversation

- **Identity** is defined in `persona.js`. The first spoken introduction and common identity and creator questions use that shared definition. Every model request also includes the same identity, separately from saved conversation history.
- **Adult conversation** is covered by the prompt in `persona.js`. Mritha can discuss lawful and sensitive subjects, including consensual adult topics. The prompt excludes assistance in planning, carrying out, or concealing illegal activity. The small local model can still misinterpret or decline a question.
- **Age confirmation** is a self-attestation saved in the current browser. It is a client-side gate.
- **Speech recognition** uses the browser's Speech Recognition API, which can rely on a vendor-hosted service. The app tries up to three interpretations, corrects familiar transcription errors, and asks for clarification when competing answers are too close to call. Corrected turns are labeled **You · interpreted**.
- **Speech output** uses a recognized local female browser voice when available for faster playback. Kokoro runs on the device as the alternative. A browser voice and Kokoro can sound different.
- **Fast answers** cover identity, basic arithmetic, and a small set of common facts without starting Qwen. For example, the heat and temperature distinction follows [OpenStax University Physics](https://openstax.org/books/university-physics-volume-2/pages/1-4-heat-transfer-specific-heat-and-calorimetry). Model-generated replies use a shorter context window and answer budget. General questions can still be slow or inaccurate.
- **Chat history** stays in local storage. The context window contains only recent turns. The current runtime uses the pinned base checkpoint and the persona prompt. The older adapters and training scripts are retained for reference.

## Run locally

From the repository root:

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Open `http://127.0.0.1:8000/` in a browser that supports speech recognition, such as Chrome. The live site uses HTTPS for microphone access. Start voice chat after confirming your age. The on-demand initial model downloads are roughly 512 MB for [Qwen2.5-0.5B-Instruct ONNX](https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct) and 92 MB for [Kokoro-82M ONNX](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX). Peak RAM and loading time depend on the device and browser.

## Where to make changes

| File | What it controls |
| --- | --- |
| `index.html`, `studio.css` | Age confirmation, voice controls, and transcript |
| `persona.js` | Name, creator, and conversation prompt |
| `speech-input.js` | Transcript corrections, recognition alternatives, arithmetic, and common facts |
| `studio.js` | Local history, microphone, speech playback, and fixed answers |
| `engine.js` | Qwen loading, recent context, and echo checks |
| `voice.js` | Kokoro voice selection and continuous audio buffering |

Before publishing, check the JavaScript with `node --check`, then test the age gate, microphone permission, creator answer, stop and restart. GitHub Pages deploys `main` from the repository root. Check **Actions** for the deployment. To undo a release, revert its commit. The former Study Room and whiteboard URLs redirect to voice chat.
