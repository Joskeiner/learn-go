/**
 * Datos de muestra para P12–P20 (§8.2 data/). El material editorial real
 * de la primera entrega se incorpora en P21; los IDs de conceptos siguen
 * §7.3 de PLAN_UI.md y el ejemplo de slices proviene del borrador verificado
 * en lecciones/slices-len-cap.md.
 */
import type { ContentData } from "../local-catalog";

export const sampleContent: ContentData = {
  topics: [
    {
      id: "concurrencia",
      title: "Concurrencia",
      summary: "Goroutines, canales, sincronización y patrones.",
    },
    {
      id: "memoria",
      title: "Memoria",
      summary: "Modelo de memoria, stack, heap y recolección de basura.",
    },
    {
      id: "runtime",
      title: "Runtime",
      summary: "Scheduler, syscalls, red y comportamiento interno.",
    },
  ],
  concepts: [
    {
      id: "canales-cierre",
      topicId: "concurrencia",
      title: "Cierre de canales",
      lessonId: "leccion-canales-cierre",
      labId: "lab-canales-cierre",
    },
    {
      id: "espera-de-tareas",
      topicId: "concurrencia",
      title: "Espera de tareas",
      lessonId: "leccion-espera-de-tareas",
      labId: "lab-espera-de-tareas",
    },
    {
      id: "exclusion-mutua",
      topicId: "concurrencia",
      title: "Exclusión mutua",
      lessonId: "leccion-exclusion-mutua",
      labId: "lab-exclusion-mutua",
    },
    {
      id: "slices-capacidad",
      topicId: "memoria",
      title: "Capacidad de slices",
      lessonId: "leccion-slices-capacidad",
      labId: "lab-slices-capacidad",
    },
    {
      id: "planificacion-bloqueo",
      topicId: "runtime",
      title: "Planificación y bloqueo",
      lessonId: "leccion-planificacion-bloqueo",
      labId: "lab-planificacion-bloqueo",
    },
  ],
  lessons: [
    {
      id: "leccion-canales-cierre",
      title: "Cierre de canales",
      level: "repaso",
      kind: "concepto",
      conceptIds: ["canales-cierre"],
      body: {
        question: "¿Qué entrega un canal cerrado con datos pendientes?",
        explanation:
          "Un canal cerrado entrega primero los valores en búfer; después cada recepción devuelve el valor cero con ok = false. range termina cuando el canal se cerró y se vació.",
        code: `package main

import "fmt"

func main() {
	ch := make(chan int, 2)
	ch <- 1
	ch <- 2
	close(ch)
	for v := range ch {
		fmt.Println(v)
	}
	v, ok := <-ch
	fmt.Println(v, ok)
}`,
        output: "1\n2\n0 false",
        outputExplanation:
          "El range drena el búfer y termina tras el cierre. La recepción final observa 0, false: no hay más valores.",
      },
    },
    {
      id: "leccion-espera-de-tareas",
      title: "Espera de tareas",
      level: "intermedio",
      kind: "concepto",
      conceptIds: ["espera-de-tareas"],
      body: {
        question: "¿Cuándo termina la espera del grupo?",
        explanation:
          "wg.Add se registra antes de lanzar cada goroutine; wg.Done se ejecuta al terminar. Wait bloquea hasta que el contador llega a cero.",
        code: `package main

import (
	"fmt"
	"sync"
)

func main() {
	var wg sync.WaitGroup
	for i := 1; i <= 3; i++ {
		wg.Add(1)
		go func(n int) {
			defer wg.Done()
			fmt.Println("tarea", n)
		}(i)
	}
	wg.Wait()
	fmt.Println("listo")
}`,
        output: "tarea 1\ntarea 2\ntarea 3\nlisto",
        outputExplanation:
          "El orden de las tareas puede variar; «listo» siempre se imprime al final porque Wait espera a las tres.",
      },
    },
    {
      id: "leccion-exclusion-mutua",
      title: "Exclusión mutua",
      level: "intermedio",
      kind: "concepto",
      conceptIds: ["exclusion-mutua"],
      body: {
        question: "¿Qué protege el mutex en este contador?",
        explanation:
          "mu.Lock serializa la lectura y escritura de n. Sin el mutex, dos goroutines pueden leer el mismo valor y perder incrementos.",
        code: `package main

import (
	"fmt"
	"sync"
)

func main() {
	var mu sync.Mutex
	var wg sync.WaitGroup
	n := 0
	for i := 0; i < 1000; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			mu.Lock()
			n++
			mu.Unlock()
		}()
	}
	wg.Wait()
	fmt.Println(n)
}`,
        output: "1000",
        outputExplanation:
          "Cada incremento ocurre en exclusión mutua: el total es exacto aunque las goroutines se planifiquen en cualquier orden.",
      },
    },
    {
      id: "leccion-slices-capacidad",
      title: "Capacidad de slices",
      level: "intermedio",
      kind: "concepto",
      conceptIds: ["slices-capacidad"],
      body: {
        question: "¿Qué slice observa el cambio?",
        explanation:
          "b := a[:1] fija la longitud en 1 y conserva capacidad 2 sobre el mismo arreglo. El primer append cabe y escribe sobre el 20 compartido; el segundo necesita un arreglo nuevo y desde ahí b es independiente.",
        code: `package main

import "fmt"

func main() {
	a := []int{10, 20}
	b := a[:1]
	fmt.Println(a, b, len(b), cap(b))

	b = append(b, 99)
	fmt.Println(a, b)

	b = append(b, 30)
	b[0] = 77
	fmt.Println(a, b)
}`,
        output: "[10 20] [10] 1 2\n[10 99] [10 99]\n[10 99] [77 99 30]",
        outputExplanation:
          "El primer append escribe 99 sobre el 20 porque hay espacio en el arreglo compartido. El segundo obtiene un arreglo nuevo; el 77 ya no afecta a a.",
      },
    },
    {
      id: "leccion-planificacion-bloqueo",
      title: "Planificación y bloqueo",
      level: "avanzado",
      kind: "concepto",
      conceptIds: ["planificacion-bloqueo"],
      body: {
        question: "¿Qué goroutine se planifica cuando una se bloquea?",
        explanation:
          "Cuando una goroutine se bloquea en un canal, el scheduler ejecuta otra goroutine lista en el mismo hilo lógico. El bloqueo de una no detiene al programa.",
        code: `package main

import "fmt"

func main() {
	ch := make(chan string)
	go func() {
		ch <- "hecho"
	}()
	fmt.Println("esperando")
	fmt.Println(<-ch)
}`,
        output: "esperando\nhecho",
        outputExplanation:
          "main se bloquea en la recepción; la goroutine emisora se planifica, envía y main se reanuda con el valor.",
      },
    },
  ],
  labs: [
    {
      id: "lab-canales-cierre",
      conceptId: "canales-cierre",
      title: "Práctica · Cierre de canales",
      code: `ch := make(chan int, 1)
ch <- 7
close(ch)
v, ok := <-ch
fmt.Println(v, ok)
v, ok = <-ch
fmt.Println(v, ok)`,
      prediction: "Predice las dos líneas antes de comprobar.",
      answer: "7 true\n0 false",
      explanation:
        "El valor en búfer se entrega con ok = true aunque el canal ya esté cerrado. La siguiente recepción devuelve el valor cero con ok = false.",
      variation:
        "Quita close(ch): la segunda recepción bloquea para siempre y el runtime reporta deadlock.",
    },
    {
      id: "lab-espera-de-tareas",
      conceptId: "espera-de-tareas",
      title: "Práctica · Espera de tareas",
      code: `var wg sync.WaitGroup
wg.Add(1)
go func() {
	defer wg.Done()
	fmt.Println("tarea")
}()
wg.Wait()
fmt.Println("fin")`,
      prediction: "¿Puede imprimirse «fin» antes que «tarea»?",
      answer: "tarea\nfin",
      explanation:
        "Wait no retorna hasta que Done decrementa el contador a cero; «fin» siempre va después.",
      variation:
        "Mueve wg.Add(1) dentro de la goroutine: Wait puede retornar antes de que el Add se registre y «fin» puede salir primero.",
    },
    {
      id: "lab-exclusion-mutua",
      conceptId: "exclusion-mutua",
      title: "Práctica · Exclusión mutua",
      code: `var mu sync.Mutex
n := 0
// 100 goroutines ejecutan 100 veces:
mu.Lock()
n++
mu.Unlock()`,
      prediction: "¿Cuánto vale n al esperar a todas las goroutines?",
      answer: "10000",
      explanation:
        "Cada incremento está protegido; no se pierden actualizaciones.",
      variation:
        "Elimina Lock/Unlock y ejecuta con -race: el detector señala la carrera y el total puede ser menor.",
    },
    {
      id: "lab-slices-capacidad",
      conceptId: "slices-capacidad",
      title: "Práctica · Capacidad de slices",
      code: `a := []int{10, 20}
b := a[:1]
b = append(b, 99)
fmt.Println(a, b)`,
      prediction: "Predice qué imprime y qué elemento se sobrescribe.",
      answer: "[10 99] [10 99]",
      explanation:
        "El append cabe en la capacidad compartida: escribe 99 sobre el 20 del arreglo que ambos slices observan.",
      variation:
        "Sustituye a[:1] por a[:1:1]: la capacidad queda en 1, el primer append copia a un arreglo nuevo y a conserva [10 20].",
    },
    {
      id: "lab-planificacion-bloqueo",
      conceptId: "planificacion-bloqueo",
      title: "Práctica · Planificación y bloqueo",
      code: `ch := make(chan int)
go func() { ch <- 1 }()
fmt.Println(<-ch)`,
      prediction: "¿Por qué no hay deadlock si el canal no tiene búfer?",
      answer: "1",
      explanation:
        "El envío sin búfer necesita un receptor listo: main se bloquea recibiendo, la goroutine se planifica y el envío completa cuando main recibe.",
      variation:
        "Quita la recepción en main: la goroutine queda bloqueada en el envío; al terminar main el programa acaba sin imprimir nada.",
    },
  ],
};
