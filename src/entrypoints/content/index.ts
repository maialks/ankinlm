import { createCsvBlob, createJsonBlob, createStyledButton } from '@/utils/utils';

let contentScriptEntrypoint;

if (import.meta.env.FIREFOX) {
  contentScriptEntrypoint = defineContentScript({
    matches: [
      'https://notebook.google.com/*',
      'https://notebooklm.google.com/*',
      'https://notebooklm.google/*',
    ],
    main() {},
  });
} else {
  contentScriptEntrypoint = defineContentScript({
    matches: [
      'https://notebook.google.com/*',
      'https://notebooklm.google.com/*',
      'https://notebooklm.google/*',
    ],
    allFrames: true,
    main() {
      let footerContainer: Element | null;
      const observer = new MutationObserver((mutations) => {
        for (const mutation of mutations) {
          for (const node of mutation.addedNodes) {
            if (
              node instanceof HTMLElement &&
              node.matches('artifact-viewer') &&
              node.classList.contains('ng-star-inserted')
            ) {
              footerContainer = node.querySelector(
                '.artifact-viewer-container .artifact-footer'
              );
            }
          }
        }
      });

      window.addEventListener('message', (event) => {
        if (event.data?.type !== 'NOTEBOOKLM_DATA') return;
        console.log('[AnkiNLM] dados recebidos', location.href);
        handleNotebookLMData(event.data.data);
      });

      observer.observe(document.body, { childList: true, subtree: true });

      function handleDownload(url: string, filename: string) {
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      }

      function handleNotebookLMData(data: string) {
        const blob = createCsvBlob(data);
        // o observer pode ter perdido o rodapé (já existia ou veio dentro de outro nó)
        footerContainer ??= document.querySelector('artifact-viewer .artifact-footer');
        if (!blob || !footerContainer) {
          console.warn('[AnkiNLM] blob ou rodapé não encontrado', { blob, footerContainer });
          return;
        }
        if (footerContainer.hasAttribute('data-ankinlm')) return; // evita botões duplicados
        footerContainer.setAttribute('data-ankinlm', '');

        const copyBtn = createStyledButton(footerContainer, 'Copy', 'content_copy');
        copyBtn.addEventListener('click', () => {
          navigator.clipboard.writeText(data);
        });

        const jsonBlob = createJsonBlob(data);
        const jsonUrl = URL.createObjectURL(jsonBlob);
        const jsonBtn = createStyledButton(footerContainer, 'Download', 'file_json');
        jsonBtn.addEventListener('click', () => handleDownload(jsonUrl, 'questions.json'));

        const url = URL.createObjectURL(blob);
        const downloadBtn = createStyledButton(footerContainer, 'Download', 'csv');

        downloadBtn.addEventListener('click', () => handleDownload(url, 'flashcards.csv'));
        const donateBtn = createStyledButton(footerContainer, '', 'coffee', [], ['padding: 0']);

        const coffeIcon = donateBtn.querySelector('mat-icon') as HTMLElement;
        if (coffeIcon) coffeIcon.style.margin = '0px';
        donateBtn.setAttribute('title', 'Buy Creator a Coffe :)');
        Array.from(footerContainer.children).forEach((element) => {
          const el = element as HTMLElement;
          el.style.padding = '0px 20px 0px 20px';
          el.style.marginRight = '10px';
          el.style.color = '#ffffff';
        });
        donateBtn.addEventListener('click', () => {
          window.open('https://buymeacoffee.com/lkmss', '_blank');
        });
      }
    },
  });
}

export default contentScriptEntrypoint;
