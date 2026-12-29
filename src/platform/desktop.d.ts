/** What the Windows app offers to the page, see `desktop/preload.js`. */
interface Window {
  desktop: {
    /** Files next to each other in one folder, by name. All of these throw when they fail. */
    documents: {
      exists: (name: string) => boolean;
      read: (name: string) => string;
      write: (name: string, content: string) => void;
      replace: (name: string, replacedName: string) => void;
    };
    /** Shows a dialog, and resolves to the index of the button that was pressed. */
    ask: (question: {
      title: string;
      message?: string;
      buttons: string[];
      /** The button that closing the dialog stands for. */
      cancelId: number;
    }) => Promise<number>;
  };
}
