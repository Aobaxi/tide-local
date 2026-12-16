const l=require('lucide');
const names='PanelLeft LayoutGrid Search MessagesSquare MessageSquare BookOpen Star Folder FolderOpen Plus Settings Settings2 Sun Moon Monitor CalendarDays ChevronDown ChevronRight ChevronLeft ChevronsUpDown ArrowUp ArrowRight ArrowUpRight AlignLeft PenLine Sparkles FileText Paperclip X Check Ellipsis Copy Square Trash2 Download RefreshCw RotateCcw RotateCw Upload Pencil PencilLine Library Layers Bookmark History Bot MessageCircle BookMarked Files TextQuote Quote WandSparkles FilePlus2 ListFilter Image Menu Archive ArrowLeft TriangleAlert CheckCheck Keyboard SlidersHorizontal SquarePen SquareTerminal ScrollText FolderPlus Maximize2 Minimize2 List Clock3 BadgeCheck BookText User FolderInput FileCode2 BrainCircuit CircleHelp Command Pin NotebookText Album LayoutDashboard Compass Lightbulb ScanText FileUp Smile FilePenLine EllipsisVertical Link Link2 FolderClosed PanelsTopLeft PanelLeftOpen PlusCircle FolderPen PanelLeftClose FileDown Save ChevronUp CornerDownLeft Feather'.split(' ');
const out={};
for(const n of names){
if(!l[n]){console.log('absent',n);continue}
out[n]=l[n][2].map(([t,a])=>'<'+t+' '+Object.entries(a).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('');
}
module.exports=Buffer.from('const glyphs='+JSON.stringify(out)+';');
