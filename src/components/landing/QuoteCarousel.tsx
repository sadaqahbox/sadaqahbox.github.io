import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft, ChevronRight, Quote, BookOpen, Play, Pause } from "lucide-react";
import quotesData from "@/data/quotes.json";

interface QuoteItem {
  id: string;
  type: "ayah" | "hadith";
  content: string;
  reference: string;
  arabic?: string;
}

const prepareQuotes = (): QuoteItem[] => {
  const ayahs: QuoteItem[] = quotesData.ayahs.slice(0, 5).map((ayah) => ({
    id: ayah.id,
    type: "ayah" as const,
    content: ayah.translation.en,
    reference: `${ayah.surah} ${ayah.verse}`,
    arabic: ayah.arabic,
  }));

  const hadiths: QuoteItem[] = quotesData.hadiths.slice(0, 5).map((hadith) => ({
    id: hadith.id,
    type: "hadith" as const,
    content: hadith.translation.en,
    reference: hadith.source.split(",")[0] ?? hadith.source,
  }));

  const mixed: QuoteItem[] = [];
  for (let i = 0; i < Math.max(ayahs.length, hadiths.length); i++) {
    const ayah = ayahs[i];
    const hadith = hadiths[i];
    if (ayah) mixed.push(ayah);
    if (hadith) mixed.push(hadith);
  }
  return mixed;
};

const allQuotes = prepareQuotes();

export function QuoteCarousel() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [direction, setDirection] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isAutoplay, setIsAutoplay] = useState(false);
  const carouselRef = useRef<HTMLDivElement>(null);

  const paginate = useCallback((newDirection: number) => {
    setDirection(newDirection);
    setCurrentIndex((prevIndex) => {
      let nextIndex = prevIndex + newDirection;
      if (nextIndex < 0) nextIndex = allQuotes.length - 1;
      if (nextIndex >= allQuotes.length) nextIndex = 0;
      return nextIndex;
    });
  }, []);

  useEffect(() => {
    if (isPaused || !isAutoplay) return;
    const timer = setInterval(() => paginate(1), 10000);
    return () => clearInterval(timer);
  }, [paginate, isPaused, isAutoplay]);

  useEffect(() => {
    const element = carouselRef.current;
    if (!element) return;

    const handleFocusIn = () => setIsPaused(true);
    const handleFocusOut = (e: FocusEvent) => {
      if (!element.contains(e.relatedTarget as Node)) {
        setIsPaused(false);
      }
    };
    const handleMouseEnter = () => setIsPaused(true);
    const handleMouseLeave = () => setIsPaused(false);

    element.addEventListener("focusin", handleFocusIn);
    element.addEventListener("focusout", handleFocusOut);
    element.addEventListener("mouseenter", handleMouseEnter);
    element.addEventListener("mouseleave", handleMouseLeave);

    return () => {
      element.removeEventListener("focusin", handleFocusIn);
      element.removeEventListener("focusout", handleFocusOut);
      element.removeEventListener("mouseenter", handleMouseEnter);
      element.removeEventListener("mouseleave", handleMouseLeave);
    };
  }, []);

  const currentQuote = allQuotes[currentIndex];
  if (!currentQuote) return null;

  return (
    <div ref={carouselRef} className="relative max-w-4xl mx-auto">
      <div className="absolute -top-12 right-0 z-20">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setIsAutoplay(!isAutoplay)}
          className="rounded-full gap-2 px-4 border-primary/20 bg-background/50 backdrop-blur-sm hover:bg-primary/10"
        >
          {isAutoplay ? (
            <>
              <Pause className="h-4 w-4" />
              <span className="text-xs font-medium">Auto-play On</span>
            </>
          ) : (
            <>
              <Play className="h-4 w-4" />
              <span className="text-xs font-medium">Auto-play Off</span>
            </>
          )}
        </Button>
      </div>

      <div className="relative">
        <AnimatePresence mode="wait" custom={direction}>
          <motion.div
            key={currentIndex}
            custom={direction}
            initial={{ opacity: 0, x: direction > 0 ? 40 : -40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: direction > 0 ? -40 : 40 }}
            transition={{ duration: 0.35, ease: "easeOut" }}
          >
            <Card className="bg-gradient-to-br from-primary/5 via-background to-secondary/10 border-primary/10">
              <CardContent className="p-6 sm:p-10">
                <div className="flex flex-col items-center text-center">
                  <motion.div
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: 0.1 }}
                    className={`p-3 rounded-full mb-5 ${
                      currentQuote.type === "ayah"
                        ? "bg-primary/10 text-primary"
                        : "bg-amber-500/10 text-amber-600"
                    }`}
                  >
                    {currentQuote.type === "ayah" ? (
                      <BookOpen className="h-5 w-5" />
                    ) : (
                      <Quote className="h-5 w-5" />
                    )}
                  </motion.div>

                  {currentQuote.arabic && (
                    <motion.p
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.15 }}
                      className="text-base sm:text-lg font-arabic leading-relaxed mb-4 max-w-3xl"
                      dir="rtl"
                    >
                      {currentQuote.arabic}
                    </motion.p>
                  )}

                  <motion.p
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                    className="text-sm sm:text-base text-foreground/80 leading-relaxed italic mb-5 max-w-2xl"
                  >
                    &ldquo;{currentQuote.content}&rdquo;
                  </motion.p>

                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.25 }}
                    className="flex items-center gap-2"
                  >
                    <Badge
                      variant={currentQuote.type === "ayah" ? "default" : "secondary"}
                      className="text-xs"
                    >
                      {currentQuote.type === "ayah" ? "Quran" : "Hadith"}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {currentQuote.reference}
                    </span>
                  </motion.div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="flex items-center justify-center gap-3 mt-6">
        <Button
          variant="outline"
          size="icon"
          onClick={() => paginate(-1)}
          className="rounded-full h-9 w-9"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>

        <div className="flex gap-1.5">
          {allQuotes.map((quote, index) => (
            <button
              key={quote.id}
              onClick={() => {
                setDirection(index > currentIndex ? 1 : -1);
                setCurrentIndex(index);
              }}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                index === currentIndex
                  ? "bg-primary w-5"
                  : "bg-primary/20 w-1.5 hover:bg-primary/40"
              }`}
              aria-label={`Go to quote ${index + 1}`}
            />
          ))}
        </div>

        <Button
          variant="outline"
          size="icon"
          onClick={() => paginate(1)}
          className="rounded-full h-9 w-9"
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
