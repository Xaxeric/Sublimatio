import { Search } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

const FILTERS = [
  { value: "all", label: "All" },
  { value: "image", label: "Images" },
  { value: "text", label: "Text" },
];

/**
 * Toolbar with filter tabs, sort selector and search input.
 *
 * @param {string} filter          Active payload type filter.
 * @param {string} sortBy          Active sort key.
 * @param {string} query           Current search text.
 * @param {Function} onFilterChange
 * @param {Function} onSortChange
 * @param {Function} onQueryChange
 */
export default function FilterToolbar({
  filter,
  sortBy,
  query,
  onFilterChange,
  onSortChange,
  onQueryChange,
}) {
  return (
    <div className="flex min-w-0 flex-col items-stretch justify-between gap-4 lg:flex-row lg:items-center">
      <Tabs value={filter} onValueChange={onFilterChange} className="min-w-0">
        <TabsList
          variant="line"
          className="h-auto w-full gap-1 overflow-x-auto rounded-lg border border-border bg-muted p-1 sm:w-auto"
        >
          {FILTERS.map((option) => (
            <TabsTrigger
              key={option.value}
              value={option.value}
              className="flex-1 rounded-md px-3 py-1.5 text-xs font-medium"
            >
              {option.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="flex min-w-0 flex-wrap items-center gap-3 sm:flex-nowrap">
        <div className="flex min-w-0 items-center gap-2">
          <Label
            htmlFor="sort-select"
            className="hidden text-xs font-normal text-muted-foreground sm:inline"
          >
            Sort:
          </Label>
          <Select value={sortBy} onValueChange={onSortChange}>
            <SelectTrigger
              id="sort-select"
              className="w-auto min-w-0 text-xs sm:min-w-40"
            >
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ttl-asc">TTL: Expiring Soonest</SelectItem>
              <SelectItem value="ttl-desc">TTL: Longest First</SelectItem>
              <SelectItem value="name-asc">Name: A to Z</SelectItem>
              <SelectItem value="name-desc">Name: Z to A</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="relative min-w-0 w-full sm:w-56 lg:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Search items by name or content..."
            className="pl-9 text-xs"
          />
        </div>
      </div>
    </div>
  );
}
