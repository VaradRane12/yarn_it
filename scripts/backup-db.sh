#!/bin/sh
# Nightly backup of the shop database and photos. Keeps 14 days.
set -e
umask 077
dir="$HOME/backups/yarnit"
day=$(date +%F)
mkdir -p "$dir"
docker exec supabase-db pg_dump -U postgres -d postgres -Fc > "$dir/db-$day.tmp"
mv "$dir/db-$day.tmp" "$dir/db-$day.dump"
# Stored files belong to the container's user, so read them through a container.
docker exec supabase-storage tar -C /var/lib/storage -cz . > "$dir/files-$day.tmp"
mv "$dir/files-$day.tmp" "$dir/files-$day.tar.gz"
find "$dir" -type f -mtime +14 -delete
