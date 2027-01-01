
          .cm-study-container {
            width: 92%;
            padding-top: 32px;
          }

          .cm-study-source,
          .cm-study-workspace {
            padding: 17px;
          }

          .cm-study-actions {
            grid-template-columns: 1fr;
          }

          .cm-study-action {
            min-height: 105px;
          }

          .cm-study-text-footer {
            align-items: flex-start;
            flex-direction: column;
          }

          .cm-study-primary {
            width: 100%;
            justify-content: center;
          }
        }
      `}</style>
    </main>
  );
}

export default function StudyPage() {
  return (
    <Suspense
      fallback={
        <div className="cm-study-loading">
          <LoaderCircle size={22} />
          Loading study workspace...
        </div>
      }
    >
      <StudyWorkspace />
    </Suspense>
  );
}
