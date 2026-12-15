/**
 * Banco de muestra para P12–P20. Cinco preguntas, una por concepto (§7.3),
 * más una variante de slices para probar la repetición. El banco editorial
 * revisado (D01/D02/D03) se integra en P23.
 */
import type { QuizData } from "../local-quiz";

export const sampleQuiz: QuizData = {
  quizVersion: "muestra-1",
  selection: ["q-r05", "q-i08", "q-i09", "q-r04", "q-a01"],
  variants: { "slices-capacidad": ["q-r04-v2"] },
  questions: [
    {
      id: "q-r05",
      conceptId: "canales-cierre",
      prompt: "¿Qué imprime este programa?",
      code: `ch := make(chan int, 1)
ch <- 5
close(ch)
v, ok := <-ch
fmt.Println(v, ok)`,
      options: [
        { id: "a", text: "0 false" },
        { id: "b", text: "5 true" },
        { id: "c", text: "5 false" },
      ],
      correctId: "b",
      explanation:
        "Un canal cerrado entrega primero los valores pendientes del búfer con ok = true. Solo después devuelve el valor cero con ok = false.",
    },
    {
      id: "q-i08",
      conceptId: "espera-de-tareas",
      prompt: "¿Cuándo retorna wg.Wait()?",
      code: `var wg sync.WaitGroup
wg.Add(2)
go func() { defer wg.Done(); trabajo(1) }()
go func() { defer wg.Done(); trabajo(2) }()
wg.Wait()`,
      options: [
        { id: "a", text: "Cuando ambas goroutines llamaron a Done" },
        { id: "b", text: "Cuando la primera goroutine termina" },
        { id: "c", text: "Inmediatamente: Wait no bloquea" },
      ],
      correctId: "a",
      explanation:
        "Wait bloquea hasta que el contador registrado con Add llega a cero; cada Done descuenta una tarea.",
    },
    {
      id: "q-i09",
      conceptId: "exclusion-mutua",
      prompt: "¿Qué garantiza mu.Lock() alrededor de n++?",
      code: `mu.Lock()
n++
mu.Unlock()`,
      options: [
        { id: "a", text: "Que n se guarda en el heap" },
        { id: "b", text: "Que las goroutines se ejecutan en orden" },
        { id: "c", text: "Que solo una goroutine a la vez lee y escribe n" },
      ],
      correctId: "c",
      explanation:
        "El mutex serializa la sección crítica: los incrementos no se pisan aunque el orden de ejecución varíe.",
    },
    {
      id: "q-r04",
      conceptId: "slices-capacidad",
      prompt: "¿Qué imprime fmt.Println(a)?",
      code: `a := []int{10, 20}
b := a[:1]
b = append(b, 99)
fmt.Println(a)`,
      options: [
        { id: "a", text: "[10 99]" },
        { id: "b", text: "[10 20]" },
        { id: "c", text: "[99 20]" },
      ],
      correctId: "a",
      explanation:
        "b comparte el arreglo con a y el append cabe en su capacidad: el 99 se escribe sobre el 20 que a también observa.",
    },
    {
      id: "q-a01",
      conceptId: "planificacion-bloqueo",
      prompt: "main se bloquea en <-ch sin búfer. ¿Qué ocurre?",
      code: `ch := make(chan int)
go func() { ch <- 1 }()
fmt.Println(<-ch)`,
      options: [
        { id: "a", text: "Deadlock: el canal no tiene búfer" },
        { id: "b", text: "El scheduler ejecuta la goroutine emisora y el envío completa" },
        { id: "c", text: "main imprime 0 sin esperar" },
      ],
      correctId: "b",
      explanation:
        "Al bloquearse main, otra goroutine lista se planifica. El envío sin búfer completa cuando el receptor está listo.",
    },
    {
      id: "q-r04-v2",
      conceptId: "slices-capacidad",
      prompt: "Variante: ¿qué imprime fmt.Println(a) ahora?",
      code: `a := []int{10, 20}
b := a[:1:1]
b = append(b, 99)
fmt.Println(a)`,
      options: [
        { id: "a", text: "[10 99]" },
        { id: "b", text: "[99 20]" },
        { id: "c", text: "[10 20]" },
      ],
      correctId: "c",
      explanation:
        "a[:1:1] limita la capacidad a 1: el primer append ya necesita un arreglo nuevo y a conserva [10 20].",
    },
  ],
};
