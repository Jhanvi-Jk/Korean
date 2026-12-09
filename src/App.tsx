import { Shell } from "./components/Shell";
import { ContentGate } from "./components/Gate";
import { AccountProvider } from "./lib/account";
import { useRoute } from "./lib/route";
import { StoreProvider } from "./lib/store";
import { AudioList, AudioPlayer } from "./screens/Audio";
import { CardSession } from "./screens/Cards";
import { GrammarDetail, GrammarList, LearnHome, VocabList } from "./screens/Learn";
import { Dashboard } from "./screens/Dashboard";
import { ExamHome, ImportExam } from "./screens/ImportExam";
import { ExamRun } from "./screens/ExamRun";
import { MockList, MockRun } from "./screens/Mock";
import { ReportHistory, ReportView } from "./screens/Report";
import { More, Settings, Structure } from "./screens/More";
import { ListeningList, ListeningView, ReadingList, ReadingView } from "./screens/Passage";
import { PlanScreen } from "./screens/Plan";
import { SyllabusScreen, UnitScreen } from "./screens/Syllabus";
import { QuizScreen } from "./screens/Quiz";
import { SpeakPractice } from "./screens/Speak";
import { MistakeRun, ReviewHome } from "./screens/Review";
import { Today } from "./screens/Today";
import { WriteEditor, WriteHome } from "./screens/Write";

function Routes() {
  const { parts } = useRoute();
  const [head, tail] = parts;
  if (!head) return <Today />;
  if (head === "learn") return <LearnHome />;
  if (head === "vocab") return <VocabList />;
  if (head === "grammar" && tail) return <GrammarDetail id={tail} />;
  if (head === "grammar") return <GrammarList />;
  if (head === "study") return <CardSession key={window.location.hash} mode={tail === "grammar" ? "grammar" : tail === "mix" ? "mix" : tail === "unit" ? "unit" : "vocab"} />;
  if (head === "audio" && tail) return <ContentGate kind="audio" id={tail}><AudioPlayer id={tail} /></ContentGate>;
  if (head === "audio") return <AudioList />;
  if (head === "read" && tail) return <ContentGate kind="reading" id={tail}><ReadingView id={tail} /></ContentGate>;
  if (head === "read") return <ReadingList />;
  if (head === "listen" && tail) return <ContentGate kind="listening" id={tail}><ListeningView id={tail} /></ContentGate>;
  if (head === "listen") return <ListeningList />;
  if (head === "write" && tail) return <ContentGate kind={tail.startsWith("w") ? "writing" : "drill"} id={tail}><WriteEditor id={tail} /></ContentGate>;
  if (head === "write") return <WriteHome />;
  if (head === "review") return <ReviewHome />;
  if (head === "mistakes") return <MistakeRun />;
  if (head === "mock" && tail) return <MockRun id={tail} />;
  if (head === "mock") return <MockList />;
  if (head === "dashboard") return <Dashboard />;
  if (head === "exam" && tail) return <ExamRun id={tail} />;
  if (head === "exam") return <ExamHome />;
  if (head === "import") return <ImportExam />;
  if (head === "reports") return <ReportHistory />;
  if (head === "report" && tail) return <ReportView id={tail} />;
  if (head === "quiz" && parts[1] && parts[2]) return <QuizScreen source={parts[1]} refId={parts[2]} />;
  if (head === "speak") return <SpeakPractice />;
  if (head === "plan") return <PlanScreen />;
  if (head === "syllabus") return <SyllabusScreen />;
  if (head === "unit" && tail) return <UnitScreen id={tail} />;
  if (head === "settings") return <Settings />;
  if (head === "structure") return <Structure />;
  if (head === "more") return <More />;
  return (
    <div>
      <h1 className="text-2xl font-bold">That page is not in the app.</h1>
      <a href="#/" className="mt-3 inline-block font-bold text-brand">
        Back to today
      </a>
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <AccountProvider>
        <Shell>
          <Routes />
        </Shell>
      </AccountProvider>
    </StoreProvider>
  );
}
