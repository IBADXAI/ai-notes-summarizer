# Nukta artwork

The login desk uses original DOM, SVG and CSS geometry. It has no model files, canvas animation loop, remote assets or WebGL dependency.

- `src/Brand.tsx` defines an open, folded page and a dot. The mark inherits its ink color. The dashboard gives the dot a terracotta fill, and the cover uses a single foil color. `public/mark.svg` follows the operating system theme.
- `src/StudyScene.tsx` draws fine contour paths across the cover and lays out a pencil, tabs, paper block, ribbon and taped checklist. The handwritten biology lesson is an authored interaction example. The separate Machine Learning sample in the workspace uses the real API.
- `src/scene.css` sets a perspective camera over a graph-paper background. The cloth cover, lining and two-sided page pivot around the spine on independent timelines. The pages turn after the cover clears the desk. Pointer position updates two CSS properties without React renders. Touch, Enter and Space toggle the same button.
- `public/grain.svg` supplies a small repeatable noise texture. `public/books.svg` and `public/paper.svg` are original line drawings for the sidebar and the source preview.
- `src/workspace.css` hinges the folder pocket toward the viewer and slides the insert into place. `src/flashcards.css` rotates the active card over two offset sheets. Hidden faces are excluded from the accessibility tree.
- Reduced motion removes the transitions, including delays. Browsers without preserved 3D transforms use a flat cover and page swap. The desk is decorative to authentication and can be skipped.

After installing the dependencies, run `npm.cmd run test:e2e` inside the frontend directory. The scene and study specs capture the artwork at multiple viewport sizes in `test-results`.
