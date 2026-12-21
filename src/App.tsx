import { Shell } from "./components/Shell";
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
import { QuizScreen } from "./screens/Quiz";
import { RecallScreen } from "./screens/Recall";
import { SpeakPractice } from "./screens/Speak";
import { MistakeRun, ReviewHome } from "./screens/Review";
import { SessionScreen } from "./screens/Session";
import { Today } from "./screens/Today";
import { WriteEditor, WriteHome } from "./screens/Write";

function Routes() {
  const { parts } = useRoute();
  const [head, tail] = parts;
  if (!head) return <Today />;
  if (head === "session") return <SessionScreen />;
  if (head === "learn") return <LearnHome />;
  if (head === "vocab") return <VocabList />;
  if (head === "grammar" && tail) return <GrammarDetail id={tail} />;
  if (head === "grammar") return <GrammarList />;
  if (head === "study") return <CardSession mode={tail === "grammar" ? "grammar" : tail === "mix" ? "mix" : "vocab"} />;
  if (head === "audio" && tail) return <AudioPlayer id={tail} />;
  if (head === "audio") return <AudioList />;
  if (head === "read" && tail) return <ReadingView id={tail} />;
  if (head === "read") return <ReadingList />;
  if (head === "listen" && tail) return <ListeningView id={tail} />;
  if (head === "listen") return <ListeningList />;
  if (head === "write" && tail) return <WriteEditor id={tail} />;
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
  if (head === "recall" && parts[1] && parts[2]) return <RecallScreen source={parts[1]} refId={parts[2]} />;
  if (head === "recall") return <RecallScreen source="plan" refId="today" />;
  if (head === "speak") return <SpeakPractice />;
  if (head === "plan") return <PlanScreen />;
  if (head === "settings") return <Settings />;
  if (head === "structure") return <Structure />;
  if (head === "more") return <More />;
  return (
    <div>
      <h1 className="text-2xl font-bold">That page is not in the app.</h1>
      <a href="#/" className="mt-3 inline-block font-bold text-pine">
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
