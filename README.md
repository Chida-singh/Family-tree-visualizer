# Family Tree Visualizer

An interactive web app for building and exploring a family tree. Built with React and React Flow, it stores people as nodes, keeps parent/partner links consistent, and arranges every generation automatically.

## Features

- **Add people:** Start from an empty canvas or load a sample family.
- **Add relatives:** From a selected person, add a child, partner or parent. A couple is linked automatically where that makes sense.
- **Edit in the side panel:** Change name, birth year, death year and gender.
- **Delete:** Remove a person; their children stay in the tree, attached to any remaining parent.
- **Placeholder names:** New people are named by relationship ("Parent 1", "Child 2", …) until you rename them.
- **Automatic layout:** Couples share a row, and generations stack top to bottom — no manual dragging needed.
- **Collapsible branches:** Use the +/− button on a person to fold their descendants away; the badge shows how many people are hidden.
- **Saved automatically:** The tree is kept in browser `localStorage`, so a refresh never loses work.
- **Import / export:** Download the tree as JSON and load it back later, with validation for malformed files.

## Getting Started

### Prerequisites

- Node.js (v16 or later recommended)
- npm (comes with Node.js)

### Installation

1. Clone the repository:
   ```sh
   git clone https://github.com/Chida-singh/Family-tree-visualizer.git
   cd Family-tree-visualizer/family-tree
   ```
2. Install dependencies:
   ```sh
   npm install
   ```
3. Start the development server:
   ```sh
   npm run dev
   ```
4. Open your browser at `http://localhost:5173` (or the port shown in your terminal).

## Usage

- **Add the first person:** Click "Add first person" on the empty canvas, or "+ New person" in the sidebar.
- **Select a person:** Click their card on the canvas to open the editor.
- **Build the family:** Use **+ Child**, **+ Partner** and **+ Parent** in the editor. Adding a grandchild from a child of a couple links both parents automatically.
- **Collapse a branch:** Click the **−** button at the corner of a person with children to hide their descendants (and the partners who married into that branch); click **+N** to bring them back.
- **Edit details:** Type in the fields; changes are saved as you go.
- **Remove a person:** Use "Remove person" and confirm.
- **Manage the tree:** Use **Export**, **Import**, **Load sample** and **Clear tree** in the sidebar.

## Project Structure

```
family-tree/
├── src/
│   ├── App.jsx                 # App shell: canvas, selection, actions
│   ├── main.jsx                # Entry point
│   ├── index.css               # Global styles and theme
│   ├── components/
│   │   ├── Sidebar.jsx         # Header, toolbar, import/export, footer
│   │   ├── PersonEditor.jsx    # Edit fields and add relatives
│   │   └── PersonNode.jsx      # Person card on the canvas
│   ├── hooks/
│   │   └── useFamilyTree.js    # Tree state, persistence and edits
│   └── model/
│       ├── familyTree.js       # Pure data model and relationship helpers
│       ├── graph.js            # Tree -> React Flow nodes and edges
│       └── layout.js           # Automatic generation-based layout
├── package.json
├── vite.config.js
└── ...
```

The data model is a plain object of `people` keyed by id, where each person lists `parents` and `partners`. All helpers in `familyTree.js` are pure and update links on both sides.

## Scripts

- `npm run dev` — start the development server
- `npm run build` — build for production
- `npm run preview` — preview the production build
- `npm run lint` — run ESLint

## Built With

- [React](https://react.dev/)
- [React Flow](https://reactflow.dev/)
- [Vite](https://vitejs.dev/)

## License

This project is open source and available under the [MIT License](LICENSE).

---

Feel free to contribute or suggest improvements!
