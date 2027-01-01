# Quiz App 🎯

![Version](https://img.shields.io/badge/version-1.0.0-purple.svg)
![License](https://img.shields.io/badge/license-MIT-green.svg)
![CI](https://github.com/ItsPinion/Quiz_App/actions/workflows/ci.yml/badge.svg)

A simple, interactive web-based quiz application built with TypeScript and Vite.

## Features

- **Interactive Quiz Interface:** Engage with a dynamic quiz interface that updates in real time as you answer questions.
- **Multiple Choice Questions:** Each question comes with several options, challenging your knowledge and decision-making skills.
- **Progress Tracking:** Keep track of your answers and see your final score at the end of the quiz.
- **Responsive Design:** A fluid layout that works across desktop and mobile devices.
- **Accessible:** Real buttons, keyboard support, focus management, and a live region for question/score updates.
- **Replayable:** A "Play again" option restarts the quiz without reloading the page.

## Getting Started

These instructions will get you a copy of the project up and running on your local machine for development and testing purposes.

### Prerequisites

- Node.js 18 or newer
- npm

### Installation

1. Clone the repository:
   ```
   git clone https://github.com/ItsPinion/Quiz_App.git
   ```
2. Navigate to the project directory:
   ```
   cd Quiz_App
   ```
3. Install the dependencies:
   ```
   npm install
   ```

### Running

- Start the development server (hot reload):
  ```
  npm run dev
  ```
- Open the URL printed in the terminal — Vite defaults to `http://localhost:5173`.
- Create a production build in `dist/`:
  ```
  npm run build
  ```
- Preview the production build:
  ```
  npm run preview
  ```

### Usage

- Click **Start** to begin the quiz.
- Answer each question; the correct option is highlighted after you choose.
- Click **Next** to move to the next question.
- When the questions run out, your score is shown.
- Click **Play again** to restart.

## Development

To contribute to the development of the Quiz App, follow these steps:

1. Fork the repository.
2. Create a branch for your feature or bug fix.
3. Make your changes and commit them.
4. Push your branch to your forked repository.
5. Submit a pull request detailing your changes.

### Tests

The test suite uses [Vitest](https://vitest.dev/). Run it once with:

```
npm test
```

Or in watch mode while developing:

```
npm run test:watch
```

`npm run build` also runs `tsc`, so type errors fail the build.

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE.md) file for details.

Questions fetched from the Open Trivia DB API are not covered by the MIT
license; they are provided under the
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) license by
Open Trivia DB contributors.

## Acknowledgments

- Vite for providing a fast and efficient development environment.
- TypeScript for providing static typing and improved code quality.
- HTML and CSS for creating a responsive and visually appealing user interface.

## Contact

For any questions or feedback, please contact the project maintainer (me) on our Discord server [Pinion's Nest](https://discord.gg/XnzQUw3FPR).

---

Enjoy taking quizzes and happy coding!
