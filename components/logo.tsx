import { ScanFace } from "lucide-react"

export function Logo({ className }: { className?: string }) {
  return (
    <div className={`flex items-center gap-2 ${className ?? ""}`}>
      <div className="flex size-9 items-center justify-center rounded-lg bg-primary">
        <ScanFace className="size-5 text-primary-foreground" />
      </div>
      <span className="font-serif text-lg font-bold tracking-tight text-foreground">
        FaceAttend
      </span>
    </div>
  )
}
